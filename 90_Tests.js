/** Smoke test ejecutable desde el editor Apps Script para validar el traductor. */
function testMvpTranslator() {
  const row = translateStelOrderRecord({
    id: 7,
    "full-reference": "INV00007",
    "payment-term-date": "2026-09-05T00:00:00+0000",
    "payment-date": "2026-09-05T00:00:00+0000",
    amount: 121,
    "tax-total-amount": 21,
    paid: true
  }, "sales");
  if (row[0] !== "7" || row[1] !== "INV00007" || row[4] !== 100 || row[5] !== 21 || row[6] !== 121 || row[9] !== "SÍ") {
    throw new Error("El traductor Stel Order no produce el contrato esperado.");
  }
  return true;
}
