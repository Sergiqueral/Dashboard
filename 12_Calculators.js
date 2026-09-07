/**
 * Calcula Base, IVA y Total respetando los signos originales del ERP.
 * Las ventas y compras conservan su signo; los abonos se fuerzan a negativo.
 */
function calculateCanonicalFinancials(rawTotal, rawTax, kind) {
  let total = normalizeNumber(rawTotal, 0);
  let tax = kind === "expenses" ? 0 : normalizeNumber(rawTax, 0);

  if (total < 0 && tax > 0) tax = -tax;
  if (total > 0 && tax < 0) tax = -tax;

  if (kind === "refunds" && total > 0) {
    total = -total;
    tax = -tax;
  }

  const base = kind === "expenses" ? total : total - tax;

  return {
    base,
    tax,
    total
  };
}