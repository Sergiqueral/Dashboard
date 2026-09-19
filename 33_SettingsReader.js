/**
 * 33_SettingsReader.js
 * Nivel: Infraestructura / Configuración
 * Responsabilidad: Lectura declarativa, cacheada y resiliente de la hoja Ajustes.
 *
 * Características clave:
 * 1. Resiliencia de etiquetas: Localiza los valores tanto por etiqueta en Columna A como por posición.
 * 2. Normalización avanzada: Soporta porcentajes ("15%", "15,00%"), monedas ("12.000 €"), fechas seriales y textos.
 * 3. Rendimiento y memoización: Lee la hoja una única vez por ejecución.
 *
 * Patrón: Namespace (IIFE) para aislar la caché de ajustes del ámbito global.
 */

const SettingsReader = (function () {
  let _settingsCache = null;

  /**
   * Convierte un número de serie de Google Sheets a objeto Date de JavaScript.
   * La época de Sheets comienza el 30/12/1899 (con ajuste por el bug de año bisiesto 1900 de Lotus 1-2-3).
   * @param {number} serial Número de serie de fecha.
   * @return {Date} Objeto Date resultante.
   */
  function serialDateToJsDate_(serial) {
    const utcDays = serial - 25569; // 25569 = 01/01/1970 en serial Sheets
    const utcValue = utcDays * 86400 * 1000;
    const dateInfo = new Date(utcValue);
    // Ajustar offset de zona horaria local
    const fractionalDay = serial - Math.floor(serial) + 0.0000001;
    const totalSeconds = Math.floor(86400 * fractionalDay);
    const seconds = totalSeconds % 60;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return new Date(
      dateInfo.getFullYear(),
      dateInfo.getMonth(),
      dateInfo.getDate(),
      hours,
      minutes,
      seconds,
    );
  }

  /**
   * Parsea cadenas de fecha en formatos comunes (dd/MM/yyyy o ISO yyyy-MM-dd).
   * @param {string} str Cadena de fecha.
   * @return {Date|null}
   */
  function parseDateString_(str) {
    if (!str || typeof str !== "string") return null;
    const trimmed = str.trim();
    // Formato dd/MM/yyyy
    const esMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
    if (esMatch) {
      const d = parseInt(esMatch[1], 10);
      const m = parseInt(esMatch[2], 10) - 1;
      const y = parseInt(esMatch[3], 10);
      const date = new Date(y, m, d);
      return !isNaN(date.getTime()) ? date : null;
    }
    // Formato ISO yyyy-MM-dd
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
    if (isoMatch) {
      const y = parseInt(isoMatch[1], 10);
      const m = parseInt(isoMatch[2], 10) - 1;
      const d = parseInt(isoMatch[3], 10);
      const date = new Date(y, m, d);
      return !isNaN(date.getTime()) ? date : null;
    }
    const nativeParsed = new Date(trimmed);
    return !isNaN(nativeParsed.getTime()) ? nativeParsed : null;
  }

  /**
   * Normaliza cadenas numéricas con posibles símbolos de porcentaje, moneda o separadores locales.
   * @param {*} value Valor crudo leído.
   * @param {Object} definition Definición del ajuste.
   * @return {number}
   */
  function parseNumberValue_(value, definition) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : definition.defaultValue;
    }
    if (typeof value === "string") {
      let cleaned = value.trim();
      const isPercent =
        cleaned.endsWith("%") || definition.format === "percentage";
      // Eliminar símbolos de moneda y caracteres de espacio
      cleaned = cleaned.replace(/[€$£%\s]/g, "");

      // Caso 1: Tiene tanto punto como coma (ej. 12.000,50 o 12,000.50)
      if (cleaned.includes(",") && cleaned.includes(".")) {
        if (cleaned.indexOf(".") < cleaned.indexOf(",")) {
          // Formato europeo: 12.000,50 -> 12000.50
          cleaned = cleaned.replace(/\./g, "").replace(",", ".");
        } else {
          // Formato anglosajón: 12,000.50 -> 12000.50
          cleaned = cleaned.replace(/,/g, "");
        }
      } else if (cleaned.includes(",")) {
        // Solo coma: decimal europeo (ej. 15,50 -> 15.50)
        cleaned = cleaned.replace(",", ".");
      } else if (cleaned.includes(".")) {
        // Solo punto: puede ser miles europeo (20.000 o 1.000.000) o decimal anglosajón
        const parts = cleaned.split(".");
        if (
          parts.length > 2 ||
          (definition.format === "currency" &&
            parts.length === 2 &&
            parts[1].length === 3)
        ) {
          cleaned = cleaned.replace(/\./g, "");
        }
      }

      const parsed = parseFloat(cleaned);
      if (!Number.isFinite(parsed)) return definition.defaultValue;
      // Si el usuario escribió "15%" o "15" en un campo de porcentaje pero el número supera 1, normalizar a decimal
      if (isPercent && parsed > 1) {
        return parsed / 100;
      }
      return parsed;
    }
    return definition.defaultValue;
  }

  /**
   * Normaliza el valor leído basándose en su definición y tipo esperado.
   * @param {*} value Valor leído de la celda.
   * @param {Object} definition Definición del ajuste del layout.
   * @return {*} Valor normalizado.
   */
  function normalizeSettingValue_(value, definition) {
    if (value === "" || value == null) return definition.defaultValue;

    if (definition.type === "number") {
      return parseNumberValue_(value, definition);
    }

    if (definition.type === "date" || definition.format === "date") {
      if (value instanceof Date && !isNaN(value.getTime())) return value;
      if (typeof value === "number" && value > 1000) {
        return serialDateToJsDate_(value);
      }
      const parsedDate = parseDateString_(String(value));
      return parsedDate || definition.defaultValue;
    }

    if (definition.type === "dropdown" || definition.type === "input") {
      return String(value).trim();
    }

    return value;
  }

  /**
   * Lee el bloque de Ajustes en una sola llamada y lo indexa por el id declarativo.
   * Aplica emparejamiento por etiqueta (Columna A) y fallback posicional para resiliencia ante inserciones.
   * @param {Spreadsheet} [optSpreadsheet] Libro opcional (ej. recién abierto tras batchUpdate).
   * @return {Object<string, *>} Valores actuales indexados por SettingsLayout.id.
   */
  function getSettings(optSpreadsheet) {
    if (_settingsCache) return _settingsCache;

    let spreadsheet =
      optSpreadsheet ||
      (typeof SpreadsheetApp !== "undefined" &&
      SpreadsheetApp.getActiveSpreadsheet
        ? SpreadsheetApp.getActiveSpreadsheet()
        : null);

    const configSheetName = SystemCatalog.getSheetName(
      SystemCatalog.SHEET_KEYS.CONFIG,
    );
    let sheet = spreadsheet
      ? spreadsheet.getSheetByName(configSheetName)
      : null;

    // Resiliencia ante creación en la misma ejecución (Sheets API batchUpdate):
    // El singleton en memoria de getActiveSpreadsheet() en Google Apps Script
    // no indexa de inmediato las hojas recién creadas mediante la API REST.
    // Si no se encuentra, forzamos recarga fresca vía openById(id).
    if (
      !sheet &&
      spreadsheet &&
      typeof SpreadsheetApp !== "undefined" &&
      SpreadsheetApp.openById
    ) {
      try {
        const freshSs = SpreadsheetApp.openById(spreadsheet.getId());
        sheet = freshSs ? freshSs.getSheetByName(configSheetName) : null;
        if (sheet) spreadsheet = freshSs;
      } catch (e) {}
    }

    if (!sheet)
      throw new Error(`No existe la hoja de configuración ${configSheetName}.`);

    const layout =
      typeof SettingsLayout !== "undefined" ? SettingsLayout : SETTINGS_LAYOUT;

    // AUTORRECONCILIACIÓN: Si la hoja física tiene menos filas que las definidas en el Layout
    // (por ejemplo, tras una actualización de versión), forzamos una reconciliación silenciosa
    // que preserve los datos existentes y añada los nuevos parámetros.
    if (
      sheet.getMaxRows() < layout.length + 1 &&
      typeof VisualCompiler !== "undefined" &&
      typeof SystemDefinitions !== "undefined"
    ) {
      const configDef = SystemDefinitions.getSystemSheetByKey("config");
      VisualCompiler.ensureSystemSheet(configDef, spreadsheet, {
        forceReconcile: true,
      });
      // Recargar la hoja tras la reconciliación
      SpreadsheetApp.flush();
    }

    const lastRow = Math.max(layout.length + 1, sheet.getLastRow());
    const rows =
      lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 3).getValues() : [];

    // Mapeo semántico por etiqueta (Columna A -> Columna B)
    const valuesByLabel = {};
    rows.forEach((row) => {
      const label = row[0] != null ? String(row[0]).trim() : "";
      if (label && row[1] !== undefined && row[1] !== "") {
        valuesByLabel[label] = row[1];
      }
    });

    const settings = {};
    const seenIds = {};

    layout.forEach((definition, index) => {
      if (seenIds[definition.id])
        throw new Error(
          `El layout de Ajustes contiene el ID duplicado ${definition.id}.`,
        );
      seenIds[definition.id] = true;
      if (definition.type === "header") return;

      // Prioridad 1: Valor emparejado por etiqueta exacta
      let rawValue = valuesByLabel[definition.label.trim()];

      // Prioridad 2: Fallback por índice físico de fila si no se encontró por etiqueta
      if (rawValue === undefined && rows[index]) {
        rawValue = rows[index][1];
      }

      settings[definition.id] = normalizeSettingValue_(rawValue, definition);
    });

    _settingsCache = Object.freeze(settings);
    return _settingsCache;
  }

  // Exponemos la API pública del módulo
  return Object.freeze({
    /**
     * Devuelve un ajuste por ID sin exponer la posición física de la fila.
     * @param {string} id - Identificador del ajuste.
     * @param {*} fallback - Valor por defecto si no existe.
     * @param {Spreadsheet} [optSpreadsheet] - Libro opcional.
     * @return {*} El valor del ajuste.
     */
    get: function (id, fallback, optSpreadsheet) {
      const settings = getSettings(optSpreadsheet);
      if (Object.prototype.hasOwnProperty.call(settings, id))
        return settings[id];
      if (arguments.length > 1) return fallback;
      throw new Error(`Ajuste no declarado: ${id}.`);
    },

    /**
     * Devuelve el diccionario completo de ajustes configurados.
     * @param {Spreadsheet} [optSpreadsheet] - Libro opcional.
     * @return {Object<string, *>}
     */
    getAll: function (optSpreadsheet) {
      return getSettings(optSpreadsheet);
    },

    /**
     * Verifica si un widget está configurado como visible en Ajustes.
     * Admite varios valores para mayor tolerancia ("Visible", "SÍ", "SI", "TRUE", "1" como true; y "Oculto", "NO", "FALSE", "0" como false).
     * @param {string} widgetId - El ID del parámetro del widget.
     * @param {boolean} defaultVal - El valor de visibilidad por defecto si el ajuste no existe.
     * @param {Spreadsheet} [optSpreadsheet] - Libro opcional.
     * @return {boolean} True si el widget debe mostrarse.
     */
    isWidgetVisible: function (widgetId, defaultVal = true, optSpreadsheet) {
      try {
        const val = this.get(
          widgetId,
          defaultVal ? "Visible" : "Oculto",
          optSpreadsheet,
        );
        if (typeof val === "boolean") return val;
        const strVal = String(val).trim().toUpperCase();
        if (["VISIBLE", "SÍ", "SI", "TRUE", "1"].includes(strVal)) return true;
        if (["OCULTO", "NO", "FALSE", "0"].includes(strVal)) return false;
        return defaultVal;
      } catch (e) {
        return defaultVal;
      }
    },

    /**
     * Invalida la lectura cacheada después de una edición programática o sincronización.
     */
    invalidateCache: function () {
      _settingsCache = null;
    },
  });
})();
