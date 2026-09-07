/**
 * 41_Core.js
 */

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
 * Asegura que el libro conserve al menos una hoja visible.
 * Google Sheets no permite eliminar la última hoja visible, aunque existan hojas ocultas.
 * @param {string[]} namesToDelete Nombres de las hojas que se van a eliminar.
 */
function preventEmptySpreadsheet(namesToDelete) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const survivingSheets = ss.getSheets().filter(sheet => !namesToDelete.includes(sheet.getName()));

  const visibleSurvivor = survivingSheets.find(sheet => !sheet.isSheetHidden());
  if (visibleSurvivor) return visibleSurvivor;

  if (survivingSheets.length > 0) {
    survivingSheets[0].showSheet();
    return survivingSheets[0];
  }

  return ss.insertSheet();
}

/**
 * Elimina físicamente un array de hojas por su nombre.
 * Ignora silenciosamente las hojas que no existen.
 * @param {string[]} sheetNames Array de nombres de hojas a destruir.
 */
function deleteSheetsByName(sheetNames) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  sheetNames.forEach(name => {
    const sheet = ss.getSheetByName(name);
    if (sheet) ss.deleteSheet(sheet);
  });
}

/**
 * SOLDADO: Invalida la caché de infraestructura en memoria.
 */
function invalidateSheetCache() {
  _sheetsEnsuredThisRun = false;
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
function ensureSheets(options) {
  const settings = options || {};
  const forceReconcile = settings.forceReconcile === true;
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (_sheetsEnsuredThisRun && !forceReconcile) return SpreadsheetApp.openById(ss.getId());

  validateSystemCatalog();
  const originalActiveSheet = ss.getActiveSheet();
  const usedSheetIds = {};
  ss.getSheets().forEach(sheet => { usedSheetIds[sheet.getSheetId()] = true; });
  const batchContext = { requests: [], usedSheetIds };

  prepareDefaultSheet(ss);
  getSystemSheetDefinitions().forEach(definition => ensureSystemSheet(definition, ss, { forceReconcile, batchContext }));

  if (batchContext.requests.length > 0) {
    Sheets.Spreadsheets.batchUpdate({ requests: batchContext.requests }, ss.getId());
    ss = SpreadsheetApp.openById(ss.getId());
  }

  // INYECCIÓN ITERATIVA LOCALIZADA
  if (forceReconcile || !_sheetsEnsuredThisRun) {
    const engineDef = getSystemSheetByKey("engine");
    const engineSheet = ss.getSheetByName(engineDef.name);
    if (engineSheet) {
      const locale = ss.getSpreadsheetLocale().toLowerCase();

      ENGINE_METRICS.forEach((metric, index) => {
        const localizedFormula = localizeEngineFormula_(metric.formula, locale);
        engineSheet.getRange(index + 2, 3).setFormula(localizedFormula);
      });
    }
  }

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
  if (config && config.getLastRow() <= 1) populateSystem();

  _sheetsEnsuredThisRun = true;
  return ss;
}

function localizeEngineFormula_(formula, locale) {
  if (!String(locale || "").toLowerCase().startsWith("es")) return formula;

  return formula
    .split('"')
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment.replace(/,/g, ";");
    })
    .join('"');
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

/** Vacía todas las hojas de datos sin tocar cabeceras, fórmulas ni hojas externas. */
function clearManagedData(options) {
  const settings = options || {};
  const names = getSystemSheetDefinitions()
    .filter(definition => definition.profile === SHEET_PROFILES.DATA)
    .map(definition => definition.name);
  const run = () => {
    removeProtections();
    clearSheetBodies(names);
    if (settings.reprotect !== false) applySheetPolicy();
    return true;
  };
  return settings.lock === false ? run() : withDocumentLock(1000, run);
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
