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
  function fetchAndValidateProviderData_(
    provider,
    credentials,
    optSpreadsheet,
  ) {
    const getSettingFn =
      typeof SettingsReader !== "undefined" ? SettingsReader.get : getSetting;

    // 1. Leer parámetros de negocio desde la configuración (24 meses por defecto)
    const rawMonths = Number(
      getSettingFn("sync_history_months", 24, optSpreadsheet),
    );
    const syncOptions = {
      syncHistoryMonths:
        Number.isFinite(rawMonths) && rawMonths > 0
          ? Math.round(rawMonths)
          : 24,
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
    return prepared;
  }

  function persistSyncTransaction_(prepared, optSpreadsheet) {
    const replaceDataFn =
      typeof Storage !== "undefined" ? Storage.replaceData : replaceData;
    let spreadsheet = optSpreadsheet || SpreadsheetApp.getActiveSpreadsheet();
    if (
      spreadsheet &&
      typeof SpreadsheetApp !== "undefined" &&
      SpreadsheetApp.openById
    ) {
      try {
        const freshSs = SpreadsheetApp.openById(spreadsheet.getId());
        if (freshSs) spreadsheet = freshSs;
      } catch (e) {}
    }
    const snapshot = captureDataSnapshot_(spreadsheet);

    try {
      replaceDataFn(prepared);
      return prepared;
    } catch (error) {
      try {
        restoreDataSnapshot_(spreadsheet, snapshot);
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
   * PRIVADA: Ejecuta la transacción completa de sincronización.
   * Mantenida por compatibilidad de interfaz interna.
   */
  function executeSyncTransaction_(provider, credentials) {
    const prepared = fetchAndValidateProviderData_(provider, credentials);
    return persistSyncTransaction_(prepared);
  }

  /**
   * PRIVADA: Captura las filas de datos gestionadas en memoria (arrays de valores).
   * No inserta ni modifica hojas temporales en el libro, preservando la estructura intacta.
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
      const sheetName = SystemCatalog.getSheetName(kind);
      const sheet = spreadsheet.getSheetByName(sheetName);
      if (!sheet) return;

      const definition = getSysSheetDef(kind);
      const dataStartRow = getTpl(definition.headerTemplate).dataStartRow;
      const columnCount = getHeaders().length;
      const rowCount = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);

      let values = [];
      if (rowCount > 0) {
        values = sheet
          .getRange(dataStartRow, 1, rowCount, columnCount)
          .getValues();
      }

      snapshot[kind] = { dataStartRow, columnCount, rowCount, values };
    });

    return snapshot;
  }

  /** PRIVADA: Restaura las filas capturadas en memoria vaciando y reescribiendo solo las 4 bases de datos. */
  function restoreDataSnapshot_(spreadsheet, snapshot) {
    Object.keys(snapshot).forEach((kind) => {
      const { dataStartRow, columnCount, rowCount, values } = snapshot[kind];
      const sheet = spreadsheet.getSheetByName(
        SystemCatalog.getSheetName(kind),
      );
      if (!sheet) return;

      const oldRows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);
      if (oldRows > 0) {
        sheet.getRange(dataStartRow, 1, oldRows, columnCount).clearContent();
      }

      if (rowCount > 0 && values && values.length > 0) {
        const requiredRows = dataStartRow + rowCount - 1;
        const currentMaxRows = sheet.getMaxRows();
        if (requiredRows > currentMaxRows) {
          sheet.insertRowsAfter(currentMaxRows, requiredRows - currentMaxRows);
        }
        sheet
          .getRange(dataStartRow, 1, rowCount, columnCount)
          .setValues(values);
      }
    });
  }

  /** PRIVADA: Descarta el snapshot en memoria tras finalizar la transacción. */
  function discardDataSnapshot_(spreadsheet, snapshot) {
    if (snapshot) {
      Object.keys(snapshot).forEach((kind) => {
        delete snapshot[kind];
      });
    }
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
     * Solo edita las 4 bases de datos (Ventas, Compras, Gastos y Abonos), sin restablecer formatos ni otras hojas.
     *
     * @param {Object} provider El adaptador del proveedor seleccionado.
     * @param {Object} credentials Las credenciales (API Key, URL).
     * @return {Object} Resultado de la sincronización.
     */
    runSynchronizedSync: function (provider, credentials, optSs) {
      // Resolución de dependencias seguras
      const withLock =
        typeof DocumentLock !== "undefined"
          ? DocumentLock.withLock
          : withDocumentLock;
      const logger = typeof Storage !== "undefined" ? Storage.log : log;
      const startedAt = Date.now();
      let ss = optSs || SpreadsheetApp.getActiveSpreadsheet();
      if (
        ss &&
        typeof SpreadsheetApp !== "undefined" &&
        SpreadsheetApp.openById
      ) {
        try {
          const freshSs = SpreadsheetApp.openById(ss.getId());
          if (freshSs) ss = freshSs;
        } catch (e) {}
      }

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

        if (ss && ss.toast && typeof UiText !== "undefined") {
          ss.toast(
            UiText.format(UiText.toasts.syncDownloading, {
              provider: provider.label,
            }),
            UiText.toasts.syncDownloadingTitle,
            15,
          );
        }

        // 1. Descarga y validación fuera del candado (no bloquea el libro durante I/O de red)
        const prepared = fetchAndValidateProviderData_(
          provider,
          credentials,
          ss,
        );

        // 2. Persistencia atómica protegida por candado con timeout adecuado (30 segundos)
        const LOCK_TIMEOUT_MS = 30000;
        return withLock(LOCK_TIMEOUT_MS, () => {
          persistSyncTransaction_(prepared, ss);

          // Auditar éxito en Logs
          logger(
            "OK",
            `Sincronización ${provider.label}`,
            prepared.totalRecords,
            Date.now() - startedAt,
            "",
          );
          return prepared;
        });
      } catch (error) {
        // Auditar fallo en Logs
        logger(
          "ERROR",
          `Sincronización ${provider.label}`,
          0,
          Date.now() - startedAt,
          error.message,
        );
        throw error; // Repropagar para que la UI muestre la alerta
      }
    },
  });
})();
