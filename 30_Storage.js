/**
 * 30_Storage.js
 * Nivel: Infraestructura (Persistencia)
 * Responsabilidad: Manejo de operaciones de escritura (I/O) en Google Sheets.
 * Patrón: Namespace (IIFE) para agrupar las operaciones de bases de datos y aislar la lógica.
 */

const Storage = (function() {

  // Dependencias dinámicas (Lazy Loading) resueltas de forma segura
  const resolveDefinition = (key) => typeof SystemDefinitions !== "undefined"
    ? SystemDefinitions.getSystemSheetByKey(key)
    : getSystemSheetByKey(key);

  const resolveHeaders = () => typeof SystemDefinitions !== "undefined"
    ? SystemDefinitions.getSystemDataHeaders()
    : getSystemDataHeaders();

  const resolveTemplate = (templateKey) => typeof SheetUtils !== "undefined"
    ? SheetUtils.getHeaderTemplate(templateKey)
    : getHeaderTemplate(templateKey);

  const resolveLogMappings = () => typeof SystemDefinitions !== "undefined"
    ? SystemDefinitions.mappings.log
    : LOG_FIELD_MAPPINGS;

  const resolveSysProperty = (key, fallback) => typeof SystemProperties !== "undefined"
    ? SystemProperties.get(key, fallback)
    : getSysProperty(key, fallback);

  /**
   * Reemplaza las filas de datos de las colecciones financieras de forma segura, sin tocar las cabeceras.
   *
   * @param {{sales: Array, purchases: Array, refunds: Array, expenses: Array}} data Datos canónicos a persistir.
   */
  function replaceData(data) {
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
      if (!sheet) return;

      const definition = resolveDefinition(kind);
      const dataStartRow = resolveTemplate(definition.headerTemplate).dataStartRow;
      const columnCount = resolveHeaders().length;
      const rows = data[kind] || [];
      const oldRows = Math.max(sheet.getLastRow() - dataStartRow + 1, 0);

      // Limpieza atómica solo de los datos antiguos
      if (oldRows > 0) sheet.getRange(dataStartRow, 1, oldRows, columnCount).clearContent();

      // Inserción en bloque
      if (rows.length > 0) sheet.getRange(dataStartRow, 1, rows.length, columnCount).setValues(rows);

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
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let sheet = ss.getSheetByName(CONFIG.sheets.log);

      // Resuelve constructores visuales de manera segura si es necesario inyectarlos
      const builder = typeof VisualCompiler !== "undefined" ? VisualCompiler.ensureSystemSheet : ensureSystemSheet;
      const definition = resolveDefinition("log");

      if (!sheet) {
        sheet = builder(definition, ss);
      }

      if (sheet.getLastRow() === 0) {
        const headerEnsurer = typeof ensureDataHeader !== "undefined" ? ensureDataHeader : () => {}; // Fallback seguro
        headerEnsurer(sheet, definition);
      }

      // --- CAPTURA DE CONTEXTO ESTRUCTURADO ---
      const activeProvider = resolveSysProperty(CONFIG.activeProviderProperty, "Ninguno");

      let activeUser = "Desconocido";
      try {
        // Intentamos capturar el email del usuario. Puede fallar según los permisos de OAuth.
        activeUser = Session.getEffectiveUser().getEmail() || "Desconocido";
      } catch(e) {
        // Fallo silencioso intencional
      }

      // Formateamos un string estructurado multilínea
      let structuredDetails = `[v${CONFIG.version || "1.0.0"} | Prov: ${activeProvider} | User: ${activeUser}]`;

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
        details: structuredDetails
      };

      const mappings = resolveLogMappings();
      const row = definition.headers.map(header => {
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
    log: logEvent
  });
})();