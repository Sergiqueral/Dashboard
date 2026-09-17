/**
 * 11_Converters.js
 * Nivel: Infraestructura / Capa Anticorrupción (ACL)
 * Responsabilidad: Utilidades puras de sanitización y conversión de datos externos al modelo canónico.
 * Patrón: Namespace (IIFE) para agrupar utilidades y evitar la contaminación del ámbito global.
 */

const Converters = (function () {
  /** Normaliza cualquier número externo a un número finito. */
  function normalizeNumber(primary, fallback) {
    if (primary != null && primary !== "") {
      const num = Number(primary);
      if (Number.isFinite(num)) return num;
    }
    const fb = Number(fallback);
    return Number.isFinite(fb) ? fb : 0;
  }

  /** Normaliza fechas a Date de Apps Script o cadena vacía, protegiendo contra desvíos por zona horaria. */
  function normalizeDate(value) {
    if (!value) return "";
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? "" : value;
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      const isoMatch =
        /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s](?:00:00:00(?:\.000)?)?(?:Z|[+-]\d{2}:?\d{2})?$)/.exec(
          trimmed,
        );
      if (isoMatch) {
        const y = parseInt(isoMatch[1], 10);
        const m = parseInt(isoMatch[2], 10) - 1;
        const d = parseInt(isoMatch[3], 10);
        const date = new Date(y, m, d);
        return Number.isNaN(date.getTime()) ? "" : date;
      }
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date;
  }

  /** Normaliza cualquier valor a String seguro (evita "null" o "undefined" en las celdas). */
  function normalizeString(value) {
    return value == null ? "" : String(value);
  }

  /** Convierte un booleano al vocabulario canónico del sistema. */
  function normalizeBoolean(isTrue) {
    return isTrue ? "SÍ" : "NO";
  }

  /**
   * Resuelve el tipo de dato de un campo según los esquemas de SystemDefinitions
   * o por convención semántica del modelo de datos.
   */
  function resolveFieldType_(header, key, value) {
    if (typeof SystemDefinitions !== "undefined" && SystemDefinitions.formats) {
      for (const fmt of SystemDefinitions.formats) {
        if (fmt.headers && fmt.headers.includes(header)) {
          return fmt.type; // "DATE", "NUMBER", etc.
        }
      }
    }

    if (
      key === "date" ||
      (typeof key === "string" &&
        (key.endsWith("Date") || key.endsWith("Fecha"))) ||
      value instanceof Date
    ) {
      return "DATE";
    }

    if (
      key === "isPaid" ||
      (typeof key === "string" && key.startsWith("is")) ||
      typeof value === "boolean"
    ) {
      return "BOOLEAN";
    }

    if (key === "base" || key === "tax" || key === "total") {
      return "NUMBER";
    }

    return "STRING";
  }

  /**
   * Construye un registro canónico estándar a partir de datos en crudo.
   * @param {Object} extractedData Diccionario con los datos extraídos del ERP.
   * @param {string} kind Tipo de registro ("sales", "purchases", "refunds", "expenses").
   * @param {string} providerId Identificador del proveedor de origen.
   * @return {Array} Fila de datos normalizada lista para ser insertada en Sheets.
   */
  function buildCanonicalRecord(extractedData, kind, providerId) {
    // 1. Motor Financiero
    const financials =
      typeof Calculators !== "undefined" &&
      Calculators.calculateCanonicalFinancials
        ? Calculators.calculateCanonicalFinancials(
            extractedData.rawTotal,
            extractedData.rawTax,
            kind,
          )
        : {
            base: Number(extractedData.rawTotal) || 0,
            tax: Number(extractedData.rawTax) || 0,
            total: Number(extractedData.rawTotal) || 0,
          };

    // 2. Unimos todos los datos limpios en un único diccionario temporal
    const payload = Object.assign({}, extractedData, financials, {
      providerId,
    });

    // 3. CONSTRUCCIÓN DINÁMICA: El catálogo decide el orden y la cantidad
    const headers =
      typeof SystemDefinitions !== "undefined" &&
      SystemDefinitions.getSystemDataHeaders
        ? SystemDefinitions.getSystemDataHeaders()
        : Object.keys(payload);
    const mappings =
      typeof SystemDefinitions !== "undefined" &&
      SystemDefinitions.mappings &&
      SystemDefinitions.mappings.data
        ? SystemDefinitions.mappings.data
        : {};

    return headers.map((header) => {
      const key = mappings[header] || header;
      const value = payload[key];
      const type = resolveFieldType_(header, key, value);

      switch (type) {
        case "DATE":
          return normalizeDate(value);
        case "BOOLEAN":
          return normalizeBoolean(value);
        case "NUMBER":
          return value; // El motor ya los normalizó
        default:
          return normalizeString(value); // Por defecto, todo es texto seguro
      }
    });
  }

  // Exponemos la API del módulo
  return Object.freeze({
    normalizeNumber,
    normalizeDate,
    normalizeString,
    normalizeBoolean,
    buildCanonicalRecord,
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.Converters = Converters;
}
