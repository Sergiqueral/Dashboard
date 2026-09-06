/** Lectura declarativa y cacheada de la hoja Ajustes. */
let _settingsCache = null;

/**
 * Lee el bloque de Ajustes en una sola llamada y lo indexa por el id declarativo.
 * @return {Object<string, *>} Valores actuales indexados por SETTINGS_LAYOUT.id.
 */
function getSettings() {
  if (_settingsCache) return _settingsCache;

  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName(CONFIG.sheets.config);
  if (!sheet) throw new Error(`No existe la hoja de configuración ${CONFIG.sheets.config}.`);

  const rows = sheet.getRange(2, 1, SETTINGS_LAYOUT.length, 3).getValues();
  const settings = {};
  const seenIds = {};

  SETTINGS_LAYOUT.forEach((definition, index) => {
    if (seenIds[definition.id]) throw new Error(`El layout de Ajustes contiene el ID duplicado ${definition.id}.`);
    seenIds[definition.id] = true;
    if (definition.type === "header") return;

    const rawValue = rows[index] && rows[index][1];
    settings[definition.id] = normalizeSettingValue_(rawValue, definition);
  });

  _settingsCache = Object.freeze(settings);
  return _settingsCache;
}

/** Devuelve un ajuste por ID sin exponer la posición física de la fila. */
function getSetting(id, fallback) {
  const settings = getSettings();
  if (Object.prototype.hasOwnProperty.call(settings, id)) return settings[id];
  if (arguments.length > 1) return fallback;
  throw new Error(`Ajuste no declarado: ${id}.`);
}

/** Invalida la lectura cacheada después de una edición programática de Ajustes. */
function invalidateSettingsCache() {
  _settingsCache = null;
}

function normalizeSettingValue_(value, definition) {
  if (value === "" || value == null) return definition.defaultValue;
  if (definition.type === "number") {
    const number = Number(value);
    return Number.isFinite(number) ? number : definition.defaultValue;
  }
  return String(value);
}
