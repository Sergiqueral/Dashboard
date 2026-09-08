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
  // 1. Leer parámetros de negocio desde la configuración
  const syncOptions = {
    syncHistoryMonths: getSetting("sync_history_months", 24)
  };

  // 2. Ejecutar la descarga inyectando las opciones
  const prepared = provider.fetchData(credentials, syncOptions);

  validateProviderData_(prepared);
  prepared.totalRecords = countProviderRecords_(prepared);

  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const snapshot = captureDataSnapshot(spreadsheet);

  try {
    replaceData(prepared);
    refreshDashboard();
    return prepared;
  } catch (error) {
    try {
      restoreDataSnapshot(spreadsheet, snapshot);
      refreshDashboard();
    } catch (rollbackError) {
      const critical = new Error(`Rollback incompleto: ${rollbackError.message}`);
      critical.code = "PARTIAL_ROLLBACK";
      critical.originalError = error.message;
      throw critical;
    }
    throw error;
  } finally {
    discardDataSnapshot(spreadsheet, snapshot);
  }
}

/**
 * Captura las filas de datos gestionadas copiandolas a hojas ocultas temporales.
 * No carga los valores en memoria: copyTo() opera en el servidor de Sheets, evitando
 * quedarnos sin memoria a medida que crece el volumen de datos sincronizados.
 */
function captureDataSnapshot(spreadsheet) {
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
function restoreDataSnapshot(spreadsheet, snapshot) {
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
function discardDataSnapshot(spreadsheet, snapshot) {
  Object.keys(snapshot).forEach(kind => {
    const backupSheet = spreadsheet.getSheetByName(snapshot[kind].backupName);
    if (backupSheet) spreadsheet.deleteSheet(backupSheet);
  });
}

/**
 * Orquesta la transacción completa de sincronización de forma segura.
 * Asume que las credenciales ya han sido validadas por la capa UI.
 *
 * @param {Object} provider El adaptador del proveedor seleccionado.
 * @param {Object} credentials Las credenciales (API Key, URL).
 * @return {Object} Resultado de la sincronización.
 */
function runSynchronizedSync(provider, credentials) {
  // Envolvemos todo en nuestro nuevo soldado de concurrencia
  return withDocumentLock(1000, () => {
    const startedAt = Date.now();

    try {
      // 1. Preparar el terreno
      removeProtections();
      ensureSheets();

      // 2. Ejecutar la transacción (ya existente en SyncGateway)
      const prepared = executeSyncTransaction(provider, credentials);

      // 3. Auditar éxito
      log("OK", `Sincronización ${provider.label}`, prepared.totalRecords, Date.now() - startedAt, "");
      return prepared;

    } catch (error) {
      // Auditar fallo
      log("ERROR", `Sincronización ${provider.label}`, 0, Date.now() - startedAt, error.message);
      throw error; // Repropagar para que la UI muestre la alerta
    } finally {
      // 4. Asegurar el estado del sistema (candados de seguridad)
      applySheetPolicy();
    }
  });
}

function validateProviderData_(data) {
  const kinds = ["sales", "purchases", "refunds", "expenses"];
  if (!data || kinds.some(kind => !Array.isArray(data[kind]))) {
    throw new Error("El proveedor no devolvió las cuatro colecciones financieras requeridas.");
  }
}

function countProviderRecords_(data) {
  return [data.sales, data.purchases, data.refunds, data.expenses]
    .reduce((total, records) => total + records.length, 0);
}