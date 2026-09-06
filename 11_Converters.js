/**
 * 11_Converters.gs
 * Capa Anticorrupción (ACL) y utilidades puras de conversión.
 */

/** Normaliza cualquier número externo a un número finito. */
function normalizeMvpNumber(primary, fallback) {
  const value = Number(primary == null ? fallback : primary);
  return Number.isFinite(value) ? value : 0;
}

/** Normaliza fechas ISO a Date de Apps Script o cadena vacía. */
function normalizeMvpDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date;
}

/** Normaliza cualquier valor a String seguro (evita "null" o "undefined" en las celdas). */
function normalizeMvpString(value) {
  return value == null ? "" : String(value);
}

/** Convierte un booleano al vocabulario canónico del sistema. */
function normalizeMvpBoolean(isTrue) {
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
    if (key === "date" || key === "paymentDate" || key === "dueDate") return normalizeMvpDate(value);
    if (key === "isPaid") return normalizeMvpBoolean(value);
    if (key === "base" || key === "tax" || key === "total") return value; // El motor ya los normalizó

    return normalizeMvpString(value); // Por defecto, todo es texto seguro
  });
}

/** Traduce el contrato externo de Stel Order al registro canónico del sistema. */
function translateStelOrderRecord(record, kind) {
  const source = record || {};
  const thirdParty = source.customer || source.supplier || source["customer-name"] || source["supplier-name"] || "Desconocido";
  const rawTotal = source.total || source.amount || source["total-amount"] || 0;
  const rawTax = source.tax || source["tax-amount"] || source["tax-total-amount"] || 0;

  return buildCanonicalRecord({
    id: source.id,
    reference: source.reference || source["full-reference"] || `ID-${source.id}`,
    date: source.date || source["invoice-date"] || source["payment-term-date"],
    concept: source.description || source.concept || source.observations || source["full-reference"] || "Registro importado",
    rawTotal,
    rawTax,
    paymentDate: source["payment-date"] || source.date,
    dueDate: source["payment-term-date"] || source.date,
    isPaid: Boolean(source.paid || source["is-paid"]),
    thirdParty,
    category: kind.toUpperCase(),
    status: "PROCESADO"
  }, kind, STEL_ORDER_PROVIDER.id);
}