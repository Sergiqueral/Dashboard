/**
 * 41_Core.js
 * Punto de entrada de Apps Script para construir el menu del libro.
 * La autorizacion de acciones sensibles se delega a withSuperadmin().
 */
/**
 * Sincroniza el proveedor activo bajo DocumentLock y actualiza las salidas derivadas.
 * @return {Object} Datos preparados y numero total de registros sincronizados.
 * @throws {Error} Si el bloqueo, la API o la escritura fallan.
 */
function syncProvider() {
  const startedAt = Date.now();
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(1000)) throw new Error(UI_TEXT.errors.syncInProgress);
  let provider = { label: "proveedor activo" };
  try {
    provider = getProvider();
    const credentials = getProviderCredentials(provider);
    if (!credentials) return false; // Cancelacion del usuario: no es un error
    removeMvpProtections();
    ensureSheets();
    const prepared = executeSyncTransaction(provider, credentials);
    log("OK", `Sincronización ${provider.label}`, prepared.totalRecords, Date.now() - startedAt, "");
    prepared.providerLabel = provider.label;
    return prepared;
  } catch (error) {
    log("ERROR", `Sincronización ${provider.label}`, 0, Date.now() - startedAt, error.message);
    throw error;
  } finally {
    applyMvpSheetPolicy();
    lock.releaseLock();
  }
}

/**
 * Detecta si el sistema está completamente instalado y configurado.
 * Un sistema solo se considera instalado al 100% si posee un proveedor activo registrado.
 * Si la instalación se interrumpió a la mitad, devolverá false para permitir la autorreparación.
 *
 * @return {boolean} True si el sistema está instalado y listo para operar.
 */
function isSystemInstalled() {
  return hasSysProperty(CONFIG.activeProviderProperty);
}

/**
 * Comprueba si existen restos de hojas o un estado de instalación incompleto.
 * @return {boolean} True si hay hojas gestionadas en el libro.
 */
function hasSystemSheets() {
  const managedNames = Object.values(CONFIG.sheets).filter(name => name !== CONFIG.sheets.log);
  return SpreadsheetApp.getActiveSpreadsheet().getSheets().some(sheet => managedNames.includes(sheet.getName()));
}

/**
 * Elimina fisicamente las hojas y credenciales del sistema. No toca hojas externas.
 * @return {boolean} True al finalizar el borrado.
 */
function uninstallSystem() {
  const startedAt = Date.now();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const managedNames = Object.values(CONFIG.sheets);
  const namesToDelete = managedNames.filter(name => name !== CONFIG.sheets.log); // Logs sobrevive como pista de auditoria

  const externalSheets = ss.getSheets().filter(sheet => !managedNames.includes(sheet.getName()));
  if (externalSheets.length === 0) ss.insertSheet(); // Salvavidas: Google exige al menos una hoja

  log("OK", "Desinstalación del sistema", 0, Date.now() - startedAt, "Sistema y secretos eliminados");

  ss.getSheets().forEach(sheet => {
    if (namesToDelete.includes(sheet.getName())) ss.deleteSheet(sheet);
  });

  const provider = getProvider(); // Leemos el proveedor activo antes de borrar su propia propiedad
  deleteSysProperty(provider.apiKeyProperty);
  deleteSysProperty(provider.baseUrlProperty);
  deleteSysProperty(CONFIG.activeProviderProperty);
  _sheetsEnsuredThisRun = false; // Las hojas gestionadas ya no existen: invalida la cache de esta ejecucion
  return true;
}

/**
 * Elimina hojas externas vacias (0 datos) para no dejar restos como "Hoja 6" tras instalar/desinstalar.
 * Nunca deja el libro sin hojas ni toca hojas externas con contenido.
 */
function cleanupBlankExternalSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const managedNames = Object.values(CONFIG.sheets);
  const allSheets = ss.getSheets();
  let remaining = allSheets.length; // Contador local: evitamos releer ss.getSheets() en cada iteracion
  allSheets.forEach(sheet => {
    if (remaining <= 1) return; // Salvaguarda: nunca dejamos el libro sin hojas
    if (managedNames.includes(sheet.getName())) return;
    if (sheet.getLastRow() > 0 || sheet.getLastColumn() > 0) return;
    ss.deleteSheet(sheet);
    remaining--;
  });
}

/**
 * Crea las hojas gestionadas y prepara sus cabeceras.
 * Idempotente dentro de una misma ejecucion.
 * @return {Spreadsheet} Libro activo preparado.
 */
let _sheetsEnsuredThisRun = false;
function ensureSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (_sheetsEnsuredThisRun) return ss;

  validateSystemCatalog();
  const originalActiveSheet = ss.getActiveSheet();

  prepareDefaultSheet(ss);
  getSystemSheetDefinitions().forEach(definition => ensureSystemSheet(definition, ss));

  // Limpieza en línea segura de salvavidas vacíos
  const managedNames = Object.values(CONFIG.sheets);
  const sheets = ss.getSheets();
  if (sheets.length > managedNames.length) {
    sheets.forEach(sheet => {
      if (!managedNames.includes(sheet.getName()) && sheet.getLastRow() === 0 && sheet.getLastColumn() === 0) {
        if (ss.getSheets().length > 1) ss.deleteSheet(sheet);
      }
    });
  }

  // CORRECCIÓN: Verificamos si la hoja original no fue eliminada por el barrendero
  if (originalActiveSheet) {
    const sheetStillExists = ss.getSheets().some(s => s.getSheetId() === originalActiveSheet.getSheetId());
    if (sheetStillExists && ss.getActiveSheet().getSheetId() !== originalActiveSheet.getSheetId()) {
      ss.setActiveSheet(originalActiveSheet);
    }
  }

  const config = ss.getSheetByName(CONFIG.sheets.config);
  if (config && config.getLastRow() <= 3) populateSystem();

  _sheetsEnsuredThisRun = true;
  return ss;
}

/** Reutiliza la hoja vacia predeterminada como Dashboard cuando es seguro. */
function prepareDefaultSheet(ss) {
  if (ss.getSheetByName(CONFIG.sheets.dashboard)) return;
  const sheets = ss.getSheets();
  if (sheets.length !== 1) return;
  const defaultSheet = sheets[0];
  if (isBlankDefaultSheet(defaultSheet, sheets.length)) defaultSheet.setName(CONFIG.sheets.dashboard);
}

/**
 * Determina si una hoja es la hoja vacia predeterminada de Google Sheets.
 * @param {Sheet} sheet Hoja candidata.
 * @param {number} totalSheets Numero total de hojas del libro.
 * @return {boolean} True solo si es la unica hoja y sus dimensiones y A1 indican que esta vacia.
 */
function isBlankDefaultSheet(sheet, totalSheets) {
  if (!sheet || totalSheets !== 1) return false;
  if (sheet.getLastRow() > 1 || sheet.getLastColumn() > 1) return false;
  return sheet.getRange(1, 1).getDisplayValue() === "";
}

/**
 * Limpia de forma selectiva el cuerpo de hojas de datos gestionadas.
 * Los Logs se conservan por defecto y las hojas externas quedan fuera.
 * @param {string|string[]|null} targetSheets Hojas de datos a limpiar; null limpia todas.
 * @param {boolean} clearLog Permite limpiar los Logs solo mediante una acción explícita.
 * @return {boolean} True al finalizar la limpieza.
 */
/**
 * Limpia de forma selectiva el cuerpo de hojas de datos gestionadas.
 * @param {string|string[]|null} targetSheets Hojas a limpiar; null limpia todas.
 * @param {boolean} clearLog Permite limpiar los Logs.
 * @param {boolean} reprotect Si es false, deja las hojas desprotegidas al terminar.
 * @return {boolean} True al finalizar la limpieza.
 */
function clearManagedData(targetSheets = null, clearLog = false, reprotect = true) {
  const startedAt = Date.now();
  const ss = ensureSheets();
  removeMvpProtections();

  const defaultDataSheets = [CONFIG.sheets.sales, CONFIG.sheets.purchases, CONFIG.sheets.refunds, CONFIG.sheets.expenses];
  const sheetsToClear = targetSheets == null
    ? defaultDataSheets
    : Array.isArray(targetSheets) ? targetSheets : [targetSheets];

  const allowedSheets = new Set(defaultDataSheets);
  sheetsToClear.forEach(name => {
    if (!allowedSheets.has(name)) throw new Error(`No se puede limpiar una hoja no gestionada: ${name}.`);
    const sheet = ss.getSheetByName(name);
    if (!sheet) return;
    const definition = SYSTEM_SHEETS.find(item => item.name === name);
    const dataStartRow = getHeaderTemplate(definition.headerTemplate).dataStartRow;
    const rows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);
    if (rows > 0) sheet.getRange(dataStartRow, 1, rows, getSystemDataHeaders().length).clearContent();
  });

  if (targetSheets == null) {
    ss.getSheetByName(CONFIG.sheets.dashboard).clear();
    refreshDashboard();
  }
  if (clearLog) ss.getSheetByName(CONFIG.sheets.log).clear();

  // NUEVO: Respetamos la decisión de no re-proteger
  if (reprotect) applyMvpSheetPolicy();

  log("OK", "Limpieza de datos", 0, Date.now() - startedAt, targetSheets ? `Hojas: ${[].concat(targetSheets).join(", ")}` : "Todas las hojas de datos");
  return true;
}

/**
 * Aplica la cabecera declarativa de una hoja y congela todas sus filas.
 * La cantidad de filas congeladas procede de headerTemplate.frozenRows.
 * @param {Sheet} sheet Hoja del sistema.
 * @param {Object=} definition Definicion declarativa; se resuelve por nombre si falta.
 */
function ensureDataHeader(sheet, definition) {
  const resolved = definition || SYSTEM_SHEETS.find(item => item.name === sheet.getName());
  if (!resolved) throw new Error(`No existe definición declarativa para ${sheet.getName()}.`);
  const template = getHeaderTemplate(resolved.headerTemplate);
  if (template.headerRows === 0 || resolved.headers.length === 0) return sheet;
  return applyConfiguredHeader(sheet, resolved, template);
}
