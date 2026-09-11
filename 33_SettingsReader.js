/**
 * 33_SettingsReader.js
 * Nivel: Infraestructura / Configuración
 * Responsabilidad: Lectura declarativa y cacheada de la hoja Ajustes.
 * Patrón: Namespace (IIFE) para aislar la caché de ajustes del ámbito global.
 */

const SettingsReader = (function() {
  let _settingsCache = null;

  /**
   * Normaliza el valor leído basándose en su definición.
   * @param {*} value Valor leído de la celda.
   * @param {Object} definition Definición del ajuste del layout.
   * @return {*} Valor normalizado.
   */
  function normalizeSettingValue_(value, definition) {
    if (value === "" || value == null) return definition.defaultValue;
    if (definition.type === "number") {
      const number = Number(value);
      return Number.isFinite(number) ? number : definition.defaultValue;
    }
    if (definition.type === "date") {
      if (value instanceof Date && !isNaN(value.getTime())) return value;
      const parsedDate = new Date(value);
      return isNaN(parsedDate.getTime()) ? definition.defaultValue : parsedDate;
    }
    return String(value);
  }

  /**
   * Lee el bloque de Ajustes en una sola llamada y lo indexa por el id declarativo.
   * @return {Object<string, *>} Valores actuales indexados por SettingsLayout.id.
   */
  function getSettings() {
    if (_settingsCache) return _settingsCache;

    // Reabrimos por ID: las hojas creadas vía Advanced Sheets Service (batchUpdate)
    // no siempre son visibles de inmediato para SpreadsheetApp en la misma ejecución.
    const spreadsheet = SpreadsheetApp.openById(SpreadsheetApp.getActiveSpreadsheet().getId());
    const sheet = spreadsheet.getSheetByName(CONFIG.sheets.config);
    if (!sheet) throw new Error(`No existe la hoja de configuración ${CONFIG.sheets.config}.`);

    const layout = typeof SettingsLayout !== "undefined" ? SettingsLayout : SETTINGS_LAYOUT;
    const rows = sheet.getRange(2, 1, layout.length, 3).getValues();

    const settings = {};
    const seenIds = {};

    layout.forEach((definition, index) => {
      if (seenIds[definition.id]) throw new Error(`El layout de Ajustes contiene el ID duplicado ${definition.id}.`);
      seenIds[definition.id] = true;
      if (definition.type === "header") return;

      const rawValue = rows[index] && rows[index][1];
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
     * @return {*} El valor del ajuste.
     */
    get: function(id, fallback) {
      const settings = getSettings();
      if (Object.prototype.hasOwnProperty.call(settings, id)) return settings[id];
      if (arguments.length > 1) return fallback;
      throw new Error(`Ajuste no declarado: ${id}.`);
    },

    /**
     * Invalida la lectura cacheada después de una edición programática de Ajustes.
     */
    invalidateCache: function() {
      _settingsCache = null;
    }
  });
})();