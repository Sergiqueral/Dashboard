/**
 * 30_Storage.js
 * Nivel: Infraestructura (Persistencia)
 * Responsabilidad: Manejo de operaciones de escritura (I/O) en Google Sheets.
 * Patrón: Namespace (IIFE) para agrupar las operaciones de bases de datos y aislar la lógica.
 */

const Storage = (function () {
  // Accesos directos a los módulos de los que depende (siempre cargados en Apps Script)
  const resolveDefinition = (key) => SystemDefinitions.getSystemSheetByKey(key);
  const resolveHeaders = () => SystemDefinitions.getSystemDataHeaders();
  const resolveTemplate = (templateKey) =>
    SheetUtils.getHeaderTemplate(templateKey);
  const resolveLogMappings = () => SystemDefinitions.mappings.log;
  const resolveSysProperty = (key, fallback) =>
    SystemProperties.get(key, fallback);

  /**
   * Reemplaza las filas de datos de las colecciones financieras de forma segura, sin tocar las cabeceras.
   *
   * @param {{sales: Array, purchases: Array, refunds: Array, expenses: Array}} data Datos canónicos a persistir.
   */
  function replaceData(data) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const mapping = {
      sales: SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.SALES),
      purchases: SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.PURCHASES),
      refunds: SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.REFUNDS),
      expenses: SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.EXPENSES),
    };

    Object.keys(mapping).forEach((kind) => {
      const sheetName = mapping[kind];
      const sheet = ss.getSheetByName(sheetName);
      if (!sheet) return;

      const definition = resolveDefinition(kind);
      const dataStartRow = resolveTemplate(
        definition.headerTemplate,
      ).dataStartRow;
      const columnCount = resolveHeaders().length;
      const rows = data[kind] || [];
      const oldRows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);

      // Limpieza atómica solo de los datos antiguos
      if (oldRows > 0)
        sheet.getRange(dataStartRow, 1, oldRows, columnCount).clearContent();

      // Inserción en bloque
      if (rows.length > 0) {
        const requiredRows = dataStartRow + rows.length - 1;
        const currentMaxRows = sheet.getMaxRows();
        if (requiredRows > currentMaxRows) {
          sheet.insertRowsAfter(currentMaxRows, requiredRows - currentMaxRows);
        }
        sheet
          .getRange(dataStartRow, 1, rows.length, columnCount)
          .setValues(rows);
      }

      // Poda de filas excedentes: evitamos que las hojas acumulen miles de filas vacías
      if (
        typeof sheet.deleteRows === "function" &&
        typeof sheet.getMaxRows === "function"
      ) {
        const finalRequiredRows =
          dataStartRow + (rows.length > 0 ? rows.length : 1) - 1;
        const safeBufferRows = 50;
        const targetMaxRows = Math.max(finalRequiredRows + safeBufferRows, 100);
        const currentMax = sheet.getMaxRows();
        if (currentMax > targetMaxRows) {
          sheet.deleteRows(targetMaxRows + 1, currentMax - targetMaxRows);
        }
      }

      // El formato numérico/fecha ya cubre toda la columna desde applyConfiguredFormats (instalación/reconciliación)
      // y clearContent/setValues no lo alteran: reaplicarlo en cada sync es trabajo redundante.
    });
  }

  /**
   * Registra una operación del sistema en la hoja Logs con contexto estructurado.
   * Nunca rompe la transacción principal si falla.
   *
   * @param {string} result Estado final (ej. "OK", "ERROR").
   * @param {string} action Tipo de operación (ej. "Sincronización").
   * @param {number} records Cantidad de registros procesados.
   * @param {number} durationMs Tiempo total que duró la ejecución.
   * @param {string|Object} details Texto o JSON con el detalle o contexto de la operación.
   */
  function logEvent(result, action, records, durationMs, details) {
    try {
      const logSheetName = SystemCatalog.getSheetName(
        SystemCatalog.SHEET_KEYS.LOG,
      );
      let ss = SpreadsheetApp.getActiveSpreadsheet();
      let sheet = ss ? ss.getSheetByName(logSheetName) : null;

      // Si no se encuentra en el objeto en memoria, intentamos refrescar vía openById
      // por si la hoja fue creada en la misma ejecución mediante Sheets API (batchUpdate)
      if (!sheet && ss) {
        try {
          const freshSs = SpreadsheetApp.openById(ss.getId());
          sheet = freshSs.getSheetByName(logSheetName);
          if (sheet) ss = freshSs;
        } catch (e) {}
      }

      const definition = resolveDefinition("log");

      if (!sheet && ss) {
        try {
          const builder =
            typeof VisualCompiler !== "undefined"
              ? VisualCompiler.ensureSystemSheet
              : ensureSystemSheet;
          sheet = builder(definition, ss);
        } catch (createErr) {
          // Si falló por colisión de nombre ("Ya existe una hoja con el nombre 'Logs'"),
          // forzamos recarga definitiva de la hoja ya existente en Google Sheets
          try {
            sheet = SpreadsheetApp.openById(ss.getId()).getSheetByName(
              logSheetName,
            );
          } catch (ignored) {}
        }
      }

      if (!sheet) {
        console.warn("Storage.log: No fue posible resolver la hoja Logs");
        return;
      }

      if (sheet.getLastRow() === 0) {
        const headerEnsurer =
          typeof Core !== "undefined" && Core.ensureDataHeader
            ? Core.ensureDataHeader
            : () => {};
        headerEnsurer(sheet, definition);
      }

      // --- CAPTURA DE CONTEXTO ESTRUCTURADO ---
      const activeProvider = resolveSysProperty(
        CONFIG.storageKeys.activeProvider,
        "Ninguno",
      );

      let activeUser = "";
      try {
        if (typeof Session !== "undefined") {
          activeUser =
            (Session.getActiveUser && Session.getActiveUser().getEmail()) ||
            (Session.getEffectiveUser &&
              Session.getEffectiveUser().getEmail()) ||
            "";
        }
      } catch (e) {
        // Fallo silencioso intencional
      }

      if (!activeUser) {
        try {
          const financeEmail =
            typeof SettingsReader !== "undefined"
              ? SettingsReader.get("finance_email")
              : "";
          activeUser = financeEmail || "Administrador";
        } catch (e) {
          activeUser = "Administrador";
        }
      }

      // Formateamos un string estructurado multilínea
      let structuredDetails = `[v${CONFIG.version || "1.0.0"} | Proveedor: ${activeProvider} | Usuario: ${activeUser}]`;

      if (details) {
        if (typeof details === "object") {
          structuredDetails += `\nPayload:\n${JSON.stringify(details, null, 2)}`;
        } else {
          structuredDetails += `\nContexto: ${details}`;
        }
      }

      const values = {
        timestamp: new Date(),
        result,
        action,
        records,
        durationMs,
        details: structuredDetails,
      };

      const mappings = resolveLogMappings();
      const row = definition.headers.map((header) => {
        const value = values[mappings[header]];
        return value === undefined ? "" : value;
      });

      sheet.appendRow(row);
      // Nota: Como la hoja Logs tiene "protected: false", no necesitamos gestionar candados aquí.
    } catch (error) {
      console.error("Fallo crítico en el motor de Logs:", error);
    }
  }

  // Revelamos únicamente el contrato público del módulo
  return Object.freeze({
    replaceData,
    log: logEvent,
  });
})();
