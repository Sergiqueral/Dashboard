/**
 * 11_Converters.js
 * Capa Anticorrupción (ACL) y utilidades puras de conversión.
 */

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

function buildCanonicalRecord(extractedData, kind, providerId) {
  // 1. Motor Financiero
  const financials = calculateCanonicalFinancials(
    extractedData.rawTotal,
    extractedData.rawTax,
    kind
  );

  // 2. Unimos todos los datos limpios en un único diccionario temporal
  const payload = Object.assign({}, extractedData, financials, { providerId });

  // 3. CONSTRUCCIÓN DINÁMICA: El catálogo decide el orden y la cantidad
  return getSystemDataHeaders().map(header => {
    const key = DATA_FIELD_MAPPINGS[header];
    const value = payload[key];

    // Aplicamos los soldados de normalización según el tipo de dato
    if (key === "date" || key === "paymentDate" || key === "dueDate") return normalizeDate(value);
    if (key === "isPaid") return normalizeBoolean(value);
    if (key === "base" || key === "tax" || key === "total") return value; // El motor ya los normalizó

    return normalizeString(value); // Por defecto, todo es texto seguro
  });
}

