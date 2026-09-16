/**
 * 04_SystemProperties.js
 * Nivel: Infraestructura / Configuración
 * Wrapper atómico y minimalista para el almacenamiento de propiedades del script.
 * Implementa caché en memoria (memoización) y operaciones de lectura/escritura en lote.
 * Patrón: Namespace (IIFE) para aislar la caché del ámbito global.
 */

const SystemProperties = (function () {
  // Variable privada y protegida gracias al closure de la IIFE.
  let _sysPropertiesCache = null;

  /**
   * 1. PRIVADA: Carga y memoriza todas las propiedades en una única llamada de red.
   */
  function getAllSysProperties_() {
    if (!_sysPropertiesCache) {
      _sysPropertiesCache =
        PropertiesService.getScriptProperties().getProperties();
    }
    return _sysPropertiesCache;
  }

  // Exponemos una API limpia (CRUD) para interactuar con las propiedades del script.
  return Object.freeze({
    /**
     * LECTURA (Singular): Extrae una propiedad. Es singular para devolver el valor primitivo directamente.
     * @param {string} key Nombre de la propiedad.
     * @param {*} defaultValue Valor a devolver si la propiedad no existe.
     * @return {string|null} El valor almacenado o el valor por defecto.
     */
    get: (key, defaultValue = null) => {
      const props = getAllSysProperties_();
      return Object.prototype.hasOwnProperty.call(props, key)
        ? props[key]
        : defaultValue;
    },

    /**
     * Comprueba la existencia de una propiedad sin confundirla con un valor vacío.
     */
    has: (key) => {
      return Object.prototype.hasOwnProperty.call(getAllSysProperties_(), key);
    },

    /**
     * ESCRITURA (Plural): Escribe 1 o múltiples propiedades en una sola llamada (Upsert).
     * @param {Object} properties Objeto con los pares { clave: "valor" }.
     */
    set: (properties, maybeValue) => {
      if (typeof properties === "string") {
        const obj = {};
        obj[properties] = maybeValue;
        properties = obj;
      }
      if (!properties || typeof properties !== "object") return;

      const stringifiedProps = {};
      const cache = getAllSysProperties_();

      Object.keys(properties).forEach((key) => {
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
    },

    /**
     * BORRADO (Plural o Singular): Elimina 1 o múltiples propiedades de forma segura.
     * Optimización de I/O: solo invoca scriptProps.deleteProperty si la clave existe físicamente en caché.
     * @param {string|string[]} keys Clave o array con los nombres de las propiedades a eliminar.
     */
    remove: (keys) => {
      if (!keys) return;
      const keyList = Array.isArray(keys) ? keys : [keys];
      if (keyList.length === 0) return;

      const cache = getAllSysProperties_();
      const scriptProps = PropertiesService.getScriptProperties();

      keyList.forEach((key) => {
        if (key && Object.prototype.hasOwnProperty.call(cache, key)) {
          scriptProps.deleteProperty(key); // Borrado físico solo si existe
          delete cache[key]; // Sincronización de la caché
        }
      });
    },
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.SystemProperties = SystemProperties;
}
