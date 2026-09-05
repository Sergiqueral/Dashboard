/** Traductores de payloads externos al contrato canonico de almacenamiento. */

/**
 * Traduce un registro Stel Order a una fila de SYSTEM_HEADER_SCHEMAS.data.
 * @param {Object} record Registro crudo del proveedor.
 * @param {string} kind sales, purchases, refunds o expenses.
 * @return {Array<*>} Fila canonica lista para setValues().
 */
function translateStelOrderRecord(record, kind) {
  const amount = normalizeMvpNumber(record.amount, record["total-amount"]);
  const signedTotal = kind === "refunds" ? -Math.abs(amount) : Math.abs(amount);
  const date = normalizeMvpDate(record.date || record["payment-term-date"] || record["utc-last-modification-date"]);
  const paymentDate = normalizeMvpDate(record["payment-date"]);
  const dueDate = normalizeMvpDate(record["payment-term-date"]);
  const tax = kind === "expenses" ? 0 : normalizeMvpNumber(record["tax-total-amount"], 0);
  const base = kind === "expenses" ? Math.abs(amount) : signedTotal - (kind === "refunds" ? -Math.abs(tax) : Math.abs(tax));
  return [
    String(record.id == null ? "" : record.id),
    String(record["full-reference"] || record.reference || ""),
    date,
    String(record.concept || record.description || record.title || ""),
    base,
    kind === "expenses" ? 0 : (kind === "refunds" ? -Math.abs(tax) : Math.abs(tax)),
    signedTotal,
    paymentDate,
    dueDate,
    canonicalPaidState(record),
    String(record["account-path"] || ""),
    String(record["expense-category-id"] || ""),
    String(record["expense-state-id"] || record["document-state-id"] || ""),
    "STEL_ORDER"
  ];
}

/** Normaliza cualquier número externo a un número finito. */
function normalizeMvpNumber(primary, fallback) {
  const value = Number(primary == null ? fallback : primary);
  return Number.isFinite(value) ? value : 0;
}

/** Normaliza fechas ISO de proveedores a Date de Apps Script o cadena vacía. */
function normalizeMvpDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date;
}

/** Convierte estados externos de pago al vocabulario canónico del . */
function canonicalPaidState(record) {
  return record.paid === true || record.settled === true ? "SÍ" : "NO";
}
