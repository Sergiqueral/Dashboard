/**
 * 40_SyncGateway.js
 * Nivel: Capa de Aplicación (Orquestador Transaccional)
 * Responsabilidad: Orquestar la sincronización de datos con soporte para transacciones atómicas (Rollback).
 * Patrón: Namespace (IIFE) para aislar la lógica transaccional del ámbito global.
 */

const SyncGateway = (function () {
  /**
   * PRIVADA: Ejecuta una sincronización preparada con commit compensatorio.
   * La descarga ocurre antes del snapshot y no modifica el libro.
   *
   * @param {Object} provider Adaptador seleccionado.
   * @param {{apiKey: string, baseUrl: string}} credentials Credenciales normalizadas.
   * @return {Object} Datos sincronizados.
   * @throws {Error} Repropaga el error original o informa de rollback fallido.
   */
  function executeSyncTransaction_(provider, credentials) {
    // Resolución segura de dependencias
    const getSettingFn =
      typeof SettingsReader !== "undefined" ? SettingsReader.get : getSetting;
    const replaceDataFn =
      typeof Storage !== "undefined" ? Storage.replaceData : replaceData;
    // Fallback hacia DashboardCore (52_DashboardCore.js)
    const refreshDashboardFn =
      typeof DashboardCore !== "undefined"
        ? DashboardCore.refreshDashboard
        : typeof refreshDashboard !== "undefined"
          ? refreshDashboard
          : () => {};

    // 1. Leer parámetros de negocio desde la configuración
    const syncOptions = {
      syncHistoryMonths: getSettingFn("sync_history_months", 24),
    };

    // 1.5. Barrera de licencia: verificar que el proveedor está activo y desbloqueado
    if (
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.isProviderUnlocked === "function"
    ) {
      if (!ProviderGateway.isProviderUnlocked(provider.id)) {
        throw new SystemError(
          `Se requiere una licencia activa para sincronizar con ${provider.label || provider.id}. Adquiere tu licencia en https://www.serveix.me`,
          ErrorCodes.LICENSE_REQUIRED,
        );
      }
    }

    // 2. Ejecutar la descarga inyectando las opciones
    const prepared = provider.fetchData(credentials, syncOptions);

    validateProviderData_(prepared);
    prepared.totalRecords = countProviderRecords_(prepared);

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const snapshot = captureDataSnapshot_(spreadsheet);

    try {
      replaceDataFn(prepared);
      if (
        typeof CashflowMatrix !== "undefined" &&
        typeof CashflowMatrix.build === "function"
      ) {
        CashflowMatrix.build(spreadsheet);
      }
      refreshDashboardFn();
      return prepared;
    } catch (error) {
      try {
        restoreDataSnapshot_(spreadsheet, snapshot);
        if (
          typeof CashflowMatrix !== "undefined" &&
          typeof CashflowMatrix.build === "function"
        ) {
          CashflowMatrix.build(spreadsheet);
        }
        refreshDashboardFn();
      } catch (rollbackError) {
        const critical = new SystemError(
          `Rollback incompleto: ${rollbackError.message}`,
          ErrorCodes.ROLLBACK_FAILED,
          { originalError: error.message },
        );
        throw critical;
      }
      throw error;
    } finally {
      discardDataSnapshot_(spreadsheet, snapshot);
    }
  }

  /**
   * PRIVADA: Captura las filas de datos gestionadas copiándolas a hojas ocultas temporales.
   * No carga los valores en memoria: copyTo() opera en el servidor de Sheets.
   */
  function captureDataSnapshot_(spreadsheet) {
    const snapshot = {};
    const getSysSheetDef =
      typeof SystemDefinitions !== "undefined"
        ? SystemDefinitions.getSystemSheetByKey
        : getSystemSheetByKey;
    const getTpl =
      typeof SheetUtils !== "undefined"
        ? SheetUtils.getHeaderTemplate
        : getHeaderTemplate;
    const getHeaders =
      typeof SystemDefinitions !== "undefined"
        ? SystemDefinitions.getSystemDataHeaders
        : getSystemDataHeaders;

    ["sales", "purchases", "refunds", "expenses"].forEach((kind) => {
      const sheetName = CONFIG.sheets[kind];
      const sheet = spreadsheet.getSheetByName(sheetName);
      if (!sheet) return;

      const definition = getSysSheetDef(kind);
      const dataStartRow = getTpl(definition.headerTemplate).dataStartRow;
      const columnCount = getHeaders().length;
      const rowCount = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);

      const backupName = `__snapshot_${kind}`;
      const existingBackup = spreadsheet.getSheetByName(backupName);
      if (existingBackup) spreadsheet.deleteSheet(existingBackup); // Restos de una ejecución previa

      const backupSheet = spreadsheet.insertSheet(backupName);
      backupSheet.hideSheet();

      if (rowCount > 0) {
        sheet
          .getRange(dataStartRow, 1, rowCount, columnCount)
          .copyTo(backupSheet.getRange(1, 1, rowCount, columnCount));
      }

      snapshot[kind] = { backupName, dataStartRow, columnCount, rowCount };
    });

    return snapshot;
  }

  /** PRIVADA: Restaura las filas capturadas copiando de vuelta desde las hojas de respaldo. */
  function restoreDataSnapshot_(spreadsheet, snapshot) {
    Object.keys(snapshot).forEach((kind) => {
      const { backupName, dataStartRow, columnCount, rowCount } =
        snapshot[kind];
      const sheet = spreadsheet.getSheetByName(CONFIG.sheets[kind]);
      const backupSheet = spreadsheet.getSheetByName(backupName);
      if (!sheet) return;

      const oldRows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);
      if (oldRows > 0)
        sheet.getRange(dataStartRow, 1, oldRows, columnCount).clearContent();

      if (rowCount > 0 && backupSheet) {
        backupSheet
          .getRange(1, 1, rowCount, columnCount)
          .copyTo(sheet.getRange(dataStartRow, 1, rowCount, columnCount));
      }
    });
  }

  /** PRIVADA: Elimina las hojas de respaldo temporales tras la transacción. */
  function discardDataSnapshot_(spreadsheet, snapshot) {
    Object.keys(snapshot).forEach((kind) => {
      const backupSheet = spreadsheet.getSheetByName(snapshot[kind].backupName);
      if (backupSheet) spreadsheet.deleteSheet(backupSheet);
    });
  }

  /** PRIVADA: Valida que el proveedor entregue las colecciones exigidas por el contrato. */
  function validateProviderData_(data) {
    const kinds = ["sales", "purchases", "refunds", "expenses"];
    if (!data || kinds.some((kind) => !Array.isArray(data[kind]))) {
      throw new Error(
        "El proveedor no devolvió las cuatro colecciones financieras requeridas.",
      );
    }
  }

  /** PRIVADA: Cuenta los registros procesados. */
  function countProviderRecords_(data) {
    return [data.sales, data.purchases, data.refunds, data.expenses].reduce(
      (total, records) => total + records.length,
      0,
    );
  }

  // Revelamos únicamente la API pública del Gateway
  return Object.freeze({
    /**
     * Orquesta la transacción completa de sincronización de forma segura.
     * Asume que las credenciales ya han sido validadas por la capa UI.
     *
     * @param {Object} provider El adaptador del proveedor seleccionado.
     * @param {Object} credentials Las credenciales (API Key, URL).
     * @return {Object} Resultado de la sincronización.
     */
    runSynchronizedSync: function (provider, credentials) {
      // Resolución de dependencias seguras
      const withLock =
        typeof DocumentLock !== "undefined"
          ? DocumentLock.withLock
          : withDocumentLock;
      const logger = typeof Storage !== "undefined" ? Storage.log : log;

      // Funciones de core que aún no están refactorizadas
      const removeProts =
        typeof Installation !== "undefined" && Installation.removeProtections
          ? Installation.removeProtections
          : typeof removeProtections !== "undefined"
            ? removeProtections
            : () => {};
      const ensureShts =
        typeof Core !== "undefined" && Core.ensureSheets
          ? Core.ensureSheets
          : typeof ensureSheets !== "undefined"
            ? ensureSheets
            : () => {};
      const applyPolicy =
        typeof Installation !== "undefined" && Installation.applySheetPolicy
          ? Installation.applySheetPolicy
          : typeof applySheetPolicy !== "undefined"
            ? applySheetPolicy
            : () => {};

      // Envolvemos todo en nuestro soldado de concurrencia
      return withLock(1000, () => {
        const startedAt = Date.now();
        const ss = SpreadsheetApp.getActiveSpreadsheet();

        try {
          if (ss && ss.toast && typeof UiText !== "undefined") {
            ss.toast(
              UiText.format(UiText.toasts.syncConnecting, {
                provider: provider.label,
              }),
              UiText.toasts.syncConnectingTitle,
              5,
            );
          }

          // 1. Preparar el terreno
          removeProts();
          ensureShts();

          if (ss && ss.toast && typeof UiText !== "undefined") {
            ss.toast(
              UiText.toasts.syncDownloading,
              UiText.toasts.syncDownloadingTitle,
              15,
            );
          }

          // 2. Ejecutar la transacción
          const prepared = executeSyncTransaction_(provider, credentials);

          // 3. Auditar éxito
          logger(
            "OK",
            `Sincronización ${provider.label}`,
            prepared.totalRecords,
            Date.now() - startedAt,
            "",
          );
          return prepared;
        } catch (error) {
          // Auditar fallo
          logger(
            "ERROR",
            `Sincronización ${provider.label}`,
            0,
            Date.now() - startedAt,
            error.message,
          );
          throw error; // Repropagar para que la UI muestre la alerta
        } finally {
          // 4. Asegurar el estado del sistema (candados de seguridad)
          applyPolicy();
        }
      });
    },
  });
})();
