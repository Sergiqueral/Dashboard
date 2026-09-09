/**
 * 23_SheetUtils.js
 * Nivel: Infraestructura / Utilidades
 * Responsabilidad: Centralizar las operaciones nativas de lectura/escritura y validación en las hojas de cálculo de Google.
 * Patrón: Namespace (IIFE) para aislar la lógica y evitar la contaminación del ámbito global.
 */

const SheetUtils = (function() {

  /**
   * Convierte un código de color Hexadecimal en un objeto de color RGB compatible con Google Sheets API.
   * @param {string} hex - El código de color hexadecimal (ej. "#1f4e78" o "1f4e78").
   * @return {Object|undefined} Diccionario con los canales red, green y blue entre 0 y 1, o undefined si no hay valor.
   */
  function hexToColor(hex) {
    if (!hex) return undefined;
    const value = hex.replace("#", "");
    return {
      red: parseInt(value.substring(0, 2), 16) / 255,
      green: parseInt(value.substring(2, 4), 16) / 255,
      blue: parseInt(value.substring(4, 6), 16) / 255
    };
  }

  /**
   * Obtiene la plantilla de configuración de la cabecera desde el catálogo del sistema.
   * Resuelve la dependencia de forma segura comprobando si el nuevo módulo SystemDefinitions está disponible.
   *
   * @param {string} key - La clave de la plantilla (ej. "database", "table").
   * @return {Object} La plantilla de la cabecera correspondiente.
   * @throws {Error} Si la plantilla solicitada no existe.
   */
  function getHeaderTemplate(key) {
    const templates = typeof SystemDefinitions !== "undefined" && SystemDefinitions.headerTemplates
      ? SystemDefinitions.headerTemplates
      : (typeof SYSTEM_HEADER_TEMPLATES !== "undefined" ? SYSTEM_HEADER_TEMPLATES : {});

    const template = templates[key || "none"];
    if (!template) throw new Error(`Plantilla de cabecera no declarada: ${key}.`);

    return template;
  }

  /**
   * Comprueba si una hoja ya tiene configurada correctamente la estructura de cabeceras esperada.
   * Esto sirve para evitar sobrescribir hojas que ya están bien configuradas.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - El objeto de la hoja actual.
   * @param {Object} definition - La definición de la hoja proveniente del catálogo.
   * @return {boolean} True si la hoja coincide con la definición esperada, false en caso contrario.
   */
  function isConfiguredSheet(sheet, definition) {
    if (!sheet) return false;

    const template = getHeaderTemplate(definition.headerTemplate);
    if (template.headerRows === 0 || !definition.headers || definition.headers.length === 0) return true;

    const expected = Array.isArray(definition.headers[0]) ? definition.headers : [definition.headers];

    // Obtenemos los valores visuales (DisplayValues) para asegurar una comparación de texto exacta
    const current = sheet.getRange(1, 1, template.headerRows, expected[0].length).getDisplayValues();
    return JSON.stringify(current) === JSON.stringify(expected);
  }

  /**
   * Recorta (elimina) las filas y columnas sobrantes de una hoja para ajustarla a las dimensiones exactas definidas.
   * Se ejecuta mediante SpreadsheetApp clásico.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja a recortar.
   * @param {Object} definition - La definición de la hoja con sus dimensiones (rows, columns).
   */
  function trimSheetToSize(sheet, definition) {
    const targetColumns = Math.max(definition.columns, sheet.getLastColumn());
    const currentMaxColumns = sheet.getMaxColumns();

    if (currentMaxColumns > targetColumns) {
      sheet.deleteColumns(targetColumns + 1, currentMaxColumns - targetColumns);
    }

    if ((definition.formats || []).length === 0) {
      const targetRows = Math.max(definition.rows, sheet.getLastRow());
      const currentMaxRows = sheet.getMaxRows();
      if (currentMaxRows > targetRows) {
        sheet.deleteRows(targetRows + 1, currentMaxRows - targetRows);
      }
    }
  }

  /**
   * Mueve físicamente una pestaña a la posición (índice) que especifica su definición.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja a mover.
   * @param {Object} definition - La definición de la hoja con su propiedad `order`.
   * @return {GoogleAppsScript.Spreadsheet.Sheet} La hoja reordenada (permite encadenamiento).
   */
  function applyConfiguredPosition(sheet, definition) {
    if (!definition.order || typeof sheet.getParent !== "function") return sheet;

    const currentIndex = sheet.getIndex();
    if (currentIndex === definition.order) return sheet;

    const spreadsheet = sheet.getParent();
    const activeSheet = spreadsheet.getActiveSheet();

    spreadsheet.setActiveSheet(sheet);
    spreadsheet.moveActiveSheet(definition.order);

    // Restauramos el foco a la hoja original si no era la actual
    if (activeSheet && activeSheet.getSheetId() !== sheet.getSheetId()) {
      spreadsheet.setActiveSheet(activeSheet);
    }

    return sheet;
  }

  /**
   * Aplica los formatos numéricos y de fecha a las columnas definidas.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja a formatear.
   * @param {Object} definition - La definición con los formatos.
   * @return {GoogleAppsScript.Spreadsheet.Sheet} La hoja modificada.
   */
  function applyConfiguredFormats(sheet, definition) {
    const template = getHeaderTemplate(definition.headerTemplate);
    if (!definition.headers || definition.headers.length === 0) return sheet;

    const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
    const rowCount = Math.max(sheet.getMaxRows() - template.dataStartRow + 1, 1);

    (definition.formats || []).forEach(format => {
      const ranges = format.headers
        .map(header => headers.indexOf(header) + 1)
        .filter(column => column > 0)
        .map(column => sheet.getRange(template.dataStartRow, column, rowCount, 1).getA1Notation());

      if (ranges.length > 0) {
        sheet.getRangeList(ranges).setNumberFormat(format.pattern);
      }
    });

    return sheet;
  }

  /**
   * Aplica los nombres de cabecera en las celdas, el formato visual (colores y tipografía)
   * y configura las filas inmovilizadas.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja de trabajo.
   * @param {Object} definition - La definición completa de la hoja.
   * @param {Object} template - La plantilla recuperada de getHeaderTemplate.
   * @return {GoogleAppsScript.Spreadsheet.Sheet} La hoja modificada.
   */
  function applyConfiguredHeader(sheet, definition, template) {
    if (!definition.headers || definition.headers.length === 0 || template.headerRows === 0) return sheet;

    const expected = Array.isArray(definition.headers[0]) ? definition.headers : [definition.headers];

    if (expected.length !== template.headerRows) {
      throw new Error(`La cabecera de ${definition.key} no coincide con la longitud de su plantilla (${template.headerRows} filas esperadas).`);
    }

    const columnCount = expected[0].length;
    const range = sheet.getRange(1, 1, template.headerRows, columnCount);

    // Solo escribimos si los valores han cambiado
    const current = range.getDisplayValues();
    if (JSON.stringify(current) !== JSON.stringify(expected)) {
      range.setValues(expected);
    }

    // Resolución segura de la función de estilos
    const styleApplier = typeof Styles !== "undefined" && Styles.applyHeaderStyle
      ? Styles.applyHeaderStyle
      : (typeof applyHeaderStyle !== "undefined" ? applyHeaderStyle : () => {});

    styleApplier(range, definition.format, template.colorFromTab ? definition.tabColor : undefined);

    sheet.setFrozenRows(template.frozenRows);
    return sheet;
  }

  /**
   * Ajusta el ancho de cada columna basándose en el catálogo de anchos por defecto de la aplicación.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja de trabajo.
   * @param {Object} definition - La definición que indica el perfil (profile) de la hoja.
   * @return {GoogleAppsScript.Spreadsheet.Sheet} La hoja modificada.
   */
  function applyConfiguredColumnWidths(sheet, definition) {
    // Resolutor de dependencias seguro
    const widthsMap = typeof SystemDefinitions !== "undefined" && SystemDefinitions.columnWidths
      ? SystemDefinitions.columnWidths
      : (typeof SYSTEM_COLUMN_WIDTHS !== "undefined" ? SYSTEM_COLUMN_WIDTHS : {});

    const widths = widthsMap[definition.profile] || {};

    if (!definition.headers || definition.headers.length === 0) return sheet;

    const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;

    headers.forEach((header, index) => {
      if (widths[header]) {
        sheet.setColumnWidth(index + 1, widths[header]);
      }
    });

    return sheet;
  }

  // Revelamos únicamente el contrato público del módulo
  return Object.freeze({
    hexToColor,
    isConfiguredSheet,
    trimSheetToSize,
    getHeaderTemplate,
    applyConfiguredPosition,
    applyConfiguredFormats,
    applyConfiguredHeader,
    applyConfiguredColumnWidths
  });
})();