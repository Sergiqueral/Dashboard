/**
 * 11_Converters.js
 * Nivel: Infraestructura / Capa Anticorrupción (ACL)
 * Responsabilidad: Utilidades puras de sanitización y conversión de datos externos al modelo canónico.
 * Patrón: Namespace (IIFE) para agrupar utilidades y evitar la contaminación del ámbito global.
 */

const Converters = (function() {

  /** Normaliza cualquier número externo a un número finito. */
  function normalizeNumber(primary, fallback) {
    const value = Number(primary == null ? fallback : primary);
    return Number.isFinite(value) ? value : 0;
  }

  /** Normaliza fechas ISO a Date de Apps Script o cadena vacía. */
  function normalizeDate(value) {
    if (!value) return "";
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
   * Construye un registro canónico estándar a partir de datos en crudo.
   * @param {Object} extractedData Diccionario con los datos extraídos del ERP.
   * @param {string} kind Tipo de registro ("sales", "purchases", "refunds", "expenses").
   * @param {string} providerId Identificador del proveedor de origen.
   * @return {Array} Fila de datos normalizada lista para ser insertada en Sheets.
   */
  function buildCanonicalRecord(extractedData, kind, providerId) {
    // 1. Motor Financiero (Nota: calculateCanonicalFinancials pasará al Namespace Calculators)
    const financials = typeof Calculators !== "undefined" && Calculators.calculateCanonicalFinancials
      ? Calculators.calculateCanonicalFinancials(extractedData.rawTotal, extractedData.rawTax, kind)
      : calculateCanonicalFinancials(extractedData.rawTotal, extractedData.rawTax, kind); // Fallback temporal

    // 2. Unimos todos los datos limpios en un único diccionario temporal
    const payload = Object.assign({}, extractedData, financials, { providerId });

    // 3. CONSTRUCCIÓN DINÁMICA: El catálogo decide el orden y la cantidad
    // Nota: Depende de SystemCatalog / 21_SystemCatalog.js (getSystemDataHeaders y DATA_FIELD_MAPPINGS)
    const headers = typeof SystemCatalog !== "undefined" && SystemCatalog.getSystemDataHeaders
      ? SystemCatalog.getSystemDataHeaders()
      : getSystemDataHeaders(); // Fallback temporal

    const mappings = typeof SystemCatalog !== "undefined" && SystemCatalog.mappings
      ? SystemCatalog.mappings.data
      : DATA_FIELD_MAPPINGS; // Fallback temporal

    return headers.map(header => {
      const key = mappings[header];
      const value = payload[key];

      // Aplicamos los soldados de normalización según el tipo de dato
      if (key === "date" || key === "paymentDate" || key === "dueDate") return normalizeDate(value);
      if (key === "isPaid") return normalizeBoolean(value);
      if (key === "base" || key === "tax" || key === "total") return value; // El motor ya los normalizó

      return normalizeString(value); // Por defecto, todo es texto seguro
    });
  }

  // Exponemos la API del módulo
  return Object.freeze({
    normalizeNumber,
    normalizeDate,
    normalizeString,
    normalizeBoolean,
    buildCanonicalRecord
  });
})();