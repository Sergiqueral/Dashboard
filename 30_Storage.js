/**
 * 30_Storage.js
 * Persiste el resultado preparado reemplazando solo filas de datos.
 * Las cabeceras se mantienen y la operacion no toca hojas externas.
 * @param {{sales: Array, purchases: Array, refunds: Array, expenses: Array}} data Datos canonicos.
 */
function replaceMvpData(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const mapping = {
    sales: CONFIG.sheets.sales,
    purchases: CONFIG.sheets.purchases,
    refunds: CONFIG.sheets.refunds,
    expenses: CONFIG.sheets.expenses
  };
  Object.keys(mapping).forEach(kind => {
    const sheetName = mapping[kind];
    const sheet = ss.getSheetByName(sheetName);
    const definition = getSystemSheetByKey(kind);
    const dataStartRow = getHeaderTemplate(definition.headerTemplate).dataStartRow;
    const columnCount = getSystemDataHeaders().length;
    const rows = data[kind] || [];
    const oldRows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);
    if (oldRows > 0) sheet.getRange(dataStartRow, 1, oldRows, columnCount).clearContent();
    if (rows.length > 0) sheet.getRange(dataStartRow, 1, rows.length, columnCount).setValues(rows);
    applyDataColumnFormats(sheet, definition, Math.max(rows.length, 1));
  });
}

function applyDataColumnFormats(sheet, definition, rowCount) {
  const dataStartRow = getHeaderTemplate(definition.headerTemplate).dataStartRow;
  const headers = definition.headers;
  (definition.formats || []).forEach(format => format.headers.forEach(header => {
    const column = headers.indexOf(header) + 1;
    if (column > 0) sheet.getRange(dataStartRow, column, rowCount, 1).setNumberFormat(format.pattern);
  }));
}

/** Registra una operacion del sistema en la hoja Historico. Nunca rompe la transaccion principal. */
function log(result, action, records, durationMs, details) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(CONFIG.sheets.log);

    if (!sheet) {
      // Autocuracion: si el usuario borro la hoja de historico, la recreamos y protegemos de nuevo
      sheet = ensureSystemSheet(getSystemSheetByKey("log"), ss);
      const protection = sheet.protect();
      protection.setWarningOnly(true);
      protection.setDescription(CONFIG.protectionSignature);
    }

    if (sheet.getLastRow() === 0) ensureDataHeader(sheet);
    const values = { timestamp: new Date(), result, action, records, durationMs, details: details || "" };
    const row = getSystemSheetByKey("log").headers.map(header => {
      const value = values[LOG_FIELD_MAPPINGS[header]];
      return value === undefined ? "" : value;
    });
    sheet.appendRow(row);
  } catch (error) {
    // Silencio condicional: un fallo del motor de logs nunca debe romper la operacion del usuario
    console.error("Fallo crítico en el motor de Logs:", error);
  }
}
