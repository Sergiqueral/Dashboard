/**
 * Calcula Base, IVA y Total aplicando signos correctos.
 * Agnóstico del proveedor. Solo sabe de números y tipos de documento.
 */
function calculateCanonicalFinancials(rawTotal, rawTax, kind) {
  const total = Math.abs(normalizeMvpNumber(rawTotal, 0));
  const tax = kind === "expenses" ? 0 : Math.abs(normalizeMvpNumber(rawTax, 0));
  const base = kind === "expenses" ? total : total - tax;

  const sign = kind === "refunds" ? -1 : 1; // Los abonos invierten el signo

  return {
    base: base * sign,
    tax: tax * sign,
    total: total * sign
  };
}