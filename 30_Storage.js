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
    // El formato numerico/fecha ya cubre toda la columna desde applyConfiguredFormats (instalacion/reconciliacion)
    // y clearContent/setValues no lo alteran: reaplicarlo en cada sync es trabajo redundante.
  });
}

/** Registra una operacion del sistema en la hoja Logs. Nunca rompe la transaccion principal. */
f/** Registra una operación del sistema en la hoja Logs con contexto estructurado. */
function log(result, action, records, durationMs, details) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(CONFIG.sheets.log);

    if (!sheet) {
      sheet = ensureSystemSheet(getSystemSheetByKey("log"), ss);
    }
    if (sheet.getLastRow() === 0) ensureDataHeader(sheet);

    // --- NUEVO: CAPTURA DE CONTEXTO ESTRUCTURADO ---
    const activeProvider = getSysProperty(CONFIG.activeProviderProperty, "Ninguno");

    let activeUser = "Desconocido";
    try {
      // Intentamos capturar el email del usuario. Puede fallar según los permisos de OAuth.
      activeUser = Session.getEffectiveUser().getEmail() || "Desconocido";
    } catch(e) {}

    // Formateamos un string estructurado multilínea
    let structuredDetails = `[v${CONFIG.version || "1.0.0"} | Prov: ${activeProvider} | User: ${activeUser}]`;

    if (details) {
      if (typeof details === "object") {
        // Si mandamos un objeto de error o un JSON, lo tabulamos
        structuredDetails += `\nPayload:\n${JSON.stringify(details, null, 2)}`;
      } else {
        // Si mandamos un string (ej. el desglose de milisegundos)
        structuredDetails += `\nContexto: ${details}`;
      }
    }
    // ------------------------------------------------

    const values = {
      timestamp: new Date(),
      result,
      action,
      records,
      durationMs,
      details: structuredDetails
    };

    const row = getSystemSheetByKey("log").headers.map(header => {
      const value = values[LOG_FIELD_MAPPINGS[header]];
      return value === undefined ? "" : value;
    });

    sheet.appendRow(row);
    // Nota: Como la hoja Logs tiene "protected: false", no necesitamos gestionar candados aquí.

  } catch (error) {
    console.error("Fallo crítico en el motor de Logs:", error);
  }
}
