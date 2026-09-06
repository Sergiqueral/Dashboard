/**
 * 05_SystemProperties.gs
 * Wrapper atómico para el almacenamiento de propiedades del script.
 */

let _sysPropertiesCache = null; // Cache de una sola lectura por ejecucion: evita round-trips repetidos a PropertiesService

/** Devuelve (y memoiza) todas las propiedades del script en una unica llamada de red. */
function getAllSysProperties_() {
  if (!_sysPropertiesCache)
    _sysPropertiesCache =
      PropertiesService.getScriptProperties().getProperties();
  return _sysPropertiesCache;
}

/** Lee una propiedad. Devuelve el valor por defecto si no existe. */
function getSysProperty(key, defaultValue = null) {
  const props = getAllSysProperties_();
  return Object.prototype.hasOwnProperty.call(props, key)
    ? props[key]
    : defaultValue;
}

/** Escribe o sobrescribe una propiedad asegurando que sea un string. */
function setSysProperty(key, value) {
  if (value == null) return deleteSysProperty(key);
  const stringValue = String(value);
  PropertiesService.getScriptProperties().setProperty(key, stringValue);
  getAllSysProperties_()[key] = stringValue; // Mantenemos la cache sincronizada
}

/** Comprueba la existencia estricta de una propiedad (incluso si está vacía). */
function hasSysProperty(key) {
  return Object.prototype.hasOwnProperty.call(getAllSysProperties_(), key);
}

/** Elimina una propiedad de forma segura. */
function deleteSysProperty(key) {
  PropertiesService.getScriptProperties().deleteProperty(key);
  delete getAllSysProperties_()[key];
}
