/**
 * 41_Core.js
 * Punto de entrada de Apps Script para construir el menu del libro.
 * La autorizacion de acciones sensibles se delega a withSuperadmin().
 */

/**
 * Soldado de concurrencia: Ejecuta una función bajo un candado exclusivo.
 * Previene que dos usuarios modifiquen el libro al mismo tiempo.
 *
 * @param {number} timeoutMs Tiempo máximo de espera para obtener el candado.
 * @param {Function} callback La lógica de negocio a ejecutar.
 * @return {*} El resultado de la función callback.
 * @throws {Error} Si el sistema está ocupado o el callback falla.
 */
function withDocumentLock(timeoutMs, callback) {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(timeoutMs)) {
    throw new Error(UI_TEXT.errors.syncInProgress || "El sistema está ocupado. Inténtalo en unos segundos.");
  }
  try {
    return callback();
  } finally {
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
 * SOLO borra el contenido del cuerpo de las hojas indicadas.
 * No gestiona candados, ni logs, ni interfaces.
 *
 * @param {string|string[]} sheetNames Nombre o array de nombres de hojas.
 */
function clearSheetBodies(sheetNames) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const names = Array.isArray(sheetNames) ? sheetNames : [sheetNames];

  names.forEach(name => {
    const sheet = ss.getSheetByName(name);
    const definition = SYSTEM_SHEETS.find(item => item.name === name);

    // Si la hoja y su definición existen, vaciamos desde su fila de datos
    if (sheet && definition) {
      const startRow = getHeaderTemplate(definition.headerTemplate).dataStartRow;
      const rows = Math.max(sheet.getLastRow() - startRow + 1, 0);
      if (rows > 0) sheet.getRange(startRow, 1, rows, sheet.getLastColumn()).clearContent();
    }
  });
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
