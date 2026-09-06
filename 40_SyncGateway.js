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
  } finally {
    discardMvpDataSnapshot(spreadsheet, snapshot);
  }
}

/**
 * Captura las filas de datos gestionadas copiandolas a hojas ocultas temporales.
 * No carga los valores en memoria: copyTo() opera en el servidor de Sheets, evitando
 * quedarnos sin memoria a medida que crece el volumen de datos sincronizados.
 */
function captureMvpDataSnapshot(spreadsheet) {
  const snapshot = {};
  ["sales", "purchases", "refunds", "expenses"].forEach(kind => {
    const sheet = spreadsheet.getSheetByName(CONFIG.sheets[kind]);
    const definition = getSystemSheetByKey(kind);
    const dataStartRow = getHeaderTemplate(definition.headerTemplate).dataStartRow;
    const columnCount = getSystemDataHeaders().length;
    const rowCount = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);

    const backupName = `__snapshot_${kind}`;
    const existingBackup = spreadsheet.getSheetByName(backupName);
    if (existingBackup) spreadsheet.deleteSheet(existingBackup); // Restos de una ejecucion previa interrumpida
    const backupSheet = spreadsheet.insertSheet(backupName);
    backupSheet.hideSheet();
    if (rowCount > 0) {
      sheet.getRange(dataStartRow, 1, rowCount, columnCount).copyTo(backupSheet.getRange(1, 1, rowCount, columnCount));
    }
    snapshot[kind] = { backupName, dataStartRow, columnCount, rowCount };
  });
  return snapshot;
}

/** Restaura las filas capturadas copiando de vuelta desde las hojas de respaldo. */
function restoreMvpDataSnapshot(spreadsheet, snapshot) {
  Object.keys(snapshot).forEach(kind => {
    const { backupName, dataStartRow, columnCount, rowCount } = snapshot[kind];
    const sheet = spreadsheet.getSheetByName(CONFIG.sheets[kind]);
    const backupSheet = spreadsheet.getSheetByName(backupName);
    const oldRows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);
    if (oldRows > 0) sheet.getRange(dataStartRow, 1, oldRows, columnCount).clearContent();
    if (rowCount > 0 && backupSheet) {
      backupSheet.getRange(1, 1, rowCount, columnCount).copyTo(sheet.getRange(dataStartRow, 1, rowCount, columnCount));
    }
  });
}

/** Elimina las hojas de respaldo temporales, se haya confirmado o revertido la transaccion. */
function discardMvpDataSnapshot(spreadsheet, snapshot) {
  Object.keys(snapshot).forEach(kind => {
    const backupSheet = spreadsheet.getSheetByName(snapshot[kind].backupName);
    if (backupSheet) spreadsheet.deleteSheet(backupSheet);
  });
}
