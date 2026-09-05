/** Gateway transaccional de sincronización del . */

/**
 * Ejecuta una sincronización preparada con commit compensatorio.
 * La descarga ocurre antes del snapshot y no modifica el libro.
 * @param {Object} provider Adaptador seleccionado.
 * @param {{apiKey: string, baseUrl: string}} credentials Credenciales normalizadas.
 * @return {Object} Datos sincronizados.
 * @throws {Error} Repropaga el error original o informa de rollback fallido.
 */
function executeSyncTransaction(provider, credentials) {
  const prepared = provider.fetchData(credentials);
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const snapshot = captureMvpDataSnapshot(spreadsheet);
  try {
    replaceMvpData(prepared);
    refreshDashboard();
    return prepared;
  } catch (error) {
    try {
      restoreMvpDataSnapshot(spreadsheet, snapshot);
      refreshDashboard();
    } catch (rollbackError) {
      const critical = new Error(`Rollback  incompleto: ${rollbackError.message}`);
      critical.code = "MVP_PARTIAL_ROLLBACK";
      critical.originalError = error.message;
      throw critical;
    }
    throw error;
  }
}

/** Captura exclusivamente las filas de datos gestionadas por el . */
function captureMvpDataSnapshot(spreadsheet) {
  const snapshot = {};
  ["sales", "purchases", "refunds", "expenses"].forEach(kind => {
    const sheet = spreadsheet.getSheetByName(CONFIG.sheets[kind]);
    const definition = getSystemSheetByKey(kind);
    const dataStartRow = getHeaderTemplate(definition.headerTemplate).dataStartRow;
    const rowCount = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);
    snapshot[kind] = rowCount > 0
      ? sheet.getRange(dataStartRow, 1, rowCount, getSystemDataHeaders().length).getValues()
      : [];
  });
  return snapshot;
}

/** Restaura las filas capturadas sin modificar cabeceras ni hojas externas. */
function restoreMvpDataSnapshot(spreadsheet, snapshot) {
  replaceMvpData(snapshot);
}
