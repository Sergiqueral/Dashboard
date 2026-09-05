/**
 * 18_SystemProperties.gs
 * Wrapper atómico para el almacenamiento de propiedades del script.
 */

/** Lee una propiedad. Devuelve el valor por defecto si no existe. */
function getSysProperty(key, defaultValue = null) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  return value !== null ? value : defaultValue;
}

/** Escribe o sobrescribe una propiedad asegurando que sea un string. */
function setSysProperty(key, value) {
  if (value == null) return deleteSysProperty(key);
  PropertiesService.getScriptProperties().setProperty(key, String(value));
}

/** Comprueba la existencia estricta de una propiedad (incluso si está vacía). */
function hasSysProperty(key) {
  const keys = PropertiesService.getScriptProperties().getKeys();
  return keys.includes(key);
}

/** Elimina una propiedad de forma segura. */
function deleteSysProperty(key) {
  PropertiesService.getScriptProperties().deleteProperty(key);
}