/**
 * 15_SheetUtils.js
 * Nivel: Infraestructura / Utilidades
 * Responsabilidad: Centralizar las operaciones nativas de lectura/escritura y validación en las hojas de cálculo de Google.
 * Patrón: Namespace (IIFE) para aislar la lógica y evitar la contaminación del ámbito global.
 */

const SheetUtils = (function () {
  /**
   * Convierte un código de color Hexadecimal en un objeto de color RGB compatible con Google Sheets API.
   * @param {string} hex - El código de color hexadecimal (ej. "#007da5" o "007da5").
   * @return {Object|undefined} Diccionario con los canales red, green y blue entre 0 y 1, o undefined si no hay valor.
   */
  function hexToColor(hex) {
    if (!hex) return undefined;
    const value = hex.replace("#", "");
    return {
      red: parseInt(value.substring(0, 2), 16) / 255,
      green: parseInt(value.substring(2, 4), 16) / 255,
      blue: parseInt(value.substring(4, 6), 16) / 255,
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
    const template = SystemDefinitions.headerTemplates[key || "none"];
    if (!template)
      throw new Error(`Plantilla de cabecera no declarada: ${key}.`);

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
    if (
      template.headerRows === 0 ||
      !definition.headers ||
      definition.headers.length === 0
    )
      return true;

    const expected = Array.isArray(definition.headers[0])
      ? definition.headers
      : [definition.headers];

    // Obtenemos los valores visuales (DisplayValues) para asegurar una comparación de texto exacta
    const current = sheet
      .getRange(1, 1, template.headerRows, expected[0].length)
      .getDisplayValues();
    return JSON.stringify(current) === JSON.stringify(expected);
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
    if (
      !definition.headers ||
      definition.headers.length === 0 ||
      template.headerRows === 0
    )
      return sheet;

    const expected = Array.isArray(definition.headers[0])
      ? definition.headers
      : [definition.headers];

    if (expected.length !== template.headerRows) {
      throw new Error(
        `La cabecera de ${definition.key} no coincide con la longitud de su plantilla (${template.headerRows} filas esperadas).`,
      );
    }

    const columnCount = expected[0].length;
    const range = sheet.getRange(1, 1, template.headerRows, columnCount);

    // Solo escribimos si los valores han cambiado
    const current = range.getDisplayValues();
    if (JSON.stringify(current) !== JSON.stringify(expected)) {
      range.setValues(expected);
    }

    Styles.applyHeaderStyle(
      range,
      definition.format,
      template.colorFromTab ? definition.tabColor : undefined,
    );

    sheet.setFrozenRows(template.frozenRows);

    // Inmovilizar columnas si está definido
    if (definition.frozenColumns) {
      sheet.setFrozenColumns(definition.frozenColumns);
    }
    return sheet;
  }

  /**
   * Traduce un identificador de formato declarativo (ej. "currency") al objeto numberFormat de Sheets API.
   * Centralizado aquí porque tanto el compilador visual como el dashboard lo necesitan.
   * @param {string} format - Tipo de formato: "date", "percentage", "currency", "text", "number".
   * @param {string} [symbol] - Símbolo de moneda opcional (ej. "$", "€") para inyección de control.
   * @return {Object} Objeto { type, pattern } compatible con userEnteredFormat.numberFormat.
   */
  function getSettingNumberFormat(format, symbol) {
    const patterns =
      typeof Styles !== "undefined" && Styles.format ? Styles.format : {};
    if (format === "date")
      return { type: "DATE", pattern: patterns.date || "dd/mm/yyyy" };
    if (format === "percentage")
      return { type: "PERCENT", pattern: patterns.percentage || "0.00%" };
    if (format === "currency") {
      let sym = symbol;
      if (
        !sym &&
        typeof SettingsReader !== "undefined" &&
        typeof SettingsReader.get === "function"
      ) {
        try {
          sym = SettingsReader.get("currency_symbol", null);
        } catch (_) {}
      }
      const pattern =
        typeof Styles !== "undefined" &&
        typeof Styles.getCurrencyFormat === "function"
          ? Styles.getCurrencyFormat(sym)
          : patterns.currency || `#,##0.00 "${sym || "€"}"`;
      return { type: "CURRENCY", pattern: pattern };
    }
    if (format === "text") return { type: "TEXT" };
    return { type: "NUMBER", pattern: patterns.number || "#,##0.00" };
  }

  /**
   * Adapta los separadores de argumentos de una fórmula (coma -> punto y coma)
   * y los separadores decimales (punto -> coma) para locales españoles.
   * @param {string} formula - Fórmula en sintaxis canónica (comas para argumentos, puntos para decimales).
   * @param {string} locale - Locale del libro (ej. "es_ES").
   * @return {string} Fórmula localizada.
   */
  function localizeFormula(formula, locale) {
    if (
      !String(locale || "")
        .toLowerCase()
        .startsWith("es")
    )
      return formula;
    return formula
      .split('"')
      .map((segment, index) => {
        if (index % 2 === 1) return segment;
        // 1. Proteger comas decimales existentes entre dígitos (ej: 1,5 -> 1__DEC__5)
        let s = segment.replace(/(\d+),(\d+)/g, "$1__DEC__$2");
        // 2. Reemplazar separadores de argumentos restantes (comas) por punto y coma
        s = s.replace(/,/g, ";");
        // 3. Restaurar comas decimales protegidas
        s = s.replace(/__DEC__/g, ",");
        // 4. Convertir puntos decimales canónicos entre dígitos (ej: 1.5 -> 1,5) a comas decimales para locale español
        s = s.replace(/(\d+)\.(\d+)/g, "$1,$2");
        return s;
      })
      .join('"');
  }

  // Revelamos únicamente el contrato público del módulo
  return Object.freeze({
    hexToColor,
    isConfiguredSheet,
    getHeaderTemplate,
    applyConfiguredHeader,
    getSettingNumberFormat,
    localizeFormula,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.SheetUtils = SheetUtils;
}
