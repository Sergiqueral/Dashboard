/**
 * 05_SystemProperties.gs
 * Wrapper atómico y minimalista para el almacenamiento de propiedades del script.
 */

let _sysPropertiesCache = null;

/** 1. PRIVADA: Carga y memoriza todas las propiedades en una única llamada de red. */
function getAllSysProperties_() {
  if (!_sysPropertiesCache) {
    _sysPropertiesCache = PropertiesService.getScriptProperties().getProperties();
  }
  return _sysPropertiesCache;
}

/**
 * 2. LECTURA (Singular): Extrae una propiedad. Es singular para devolver el valor primitivo directamente.
 * @param {string} key Nombre de la propiedad.
 * @param {*} defaultValue Valor a devolver si la propiedad no existe.
 * @return {string|null} El valor almacenado o el valor por defecto.
 */
function getSysProperty(key, defaultValue = null) {
  const props = getAllSysProperties_();
  return Object.prototype.hasOwnProperty.call(props, key) ? props[key] : defaultValue;
}

/** Comprueba la existencia de una propiedad sin confundirla con un valor vacío. */
function hasSysProperty(key) {
  return Object.prototype.hasOwnProperty.call(getAllSysProperties_(), key);
}

/**
 * 3. ESCRITURA (Plural): Escribe 1 o múltiples propiedades en una sola llamada (Upsert).
 * Reemplaza a setSysProperty. Si solo quieres guardar una: setSysProperties({ CLAVE: "Valor" })
 * @param {Object} properties Objeto con los pares { clave: "valor" }.
 */
function setSysProperties(properties) {
  if (!properties || typeof properties !== "object") return;

  const stringifiedProps = {};
  const cache = getAllSysProperties_();

  Object.keys(properties).forEach(key => {
    const value = properties[key];
    if (value != null) {
      const stringValue = String(value);
      stringifiedProps[key] = stringValue;
      cache[key] = stringValue; // Sincroniza la caché
    }
  });

  if (Object.keys(stringifiedProps).length > 0) {
    PropertiesService.getScriptProperties().setProperties(stringifiedProps);
  }
}

/**
 * 4. BORRADO (Plural): Elimina 1 o múltiples propiedades.
 * Reemplaza a deleteSysProperty. Si solo quieres borrar una: deleteSysProperties(["CLAVE"])
 * @param {string[]} keys Array con los nombres de las propiedades a eliminar.
 */
function deleteSysProperties(keys) {
  if (!Array.isArray(keys) || keys.length === 0) return;

  const cache = getAllSysProperties_();
  const scriptProps = PropertiesService.getScriptProperties();

  keys.forEach(key => {
    scriptProps.deleteProperty(key); // Borrado físico
    delete cache[key];               // Borrado de la caché
  });
}

