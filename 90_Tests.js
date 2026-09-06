/**
 * 90_Tests.js
 * Smoke test ejecutable desde el editor Apps Script para validar la Capa Anticorrupción.
 */
function testMvpTranslator() {
  // --- TEST 1: Ventas (Factura Ordinaria) ---
  const salesRow = translateStelOrderRecord({
    id: 7,
    "full-reference": "INV00007",
    "payment-term-date": "2026-09-05T00:00:00+0000",
    "payment-date": "2026-09-05T00:00:00+0000",
    amount: 121,
    "tax-total-amount": 21,
    paid: true
  }, "sales");

  if (salesRow[0] !== "7" || salesRow[1] !== "INV00007" || salesRow[4] !== 100 || salesRow[5] !== 21 || salesRow[6] !== 121 || salesRow[9] !== "SÍ") {
    throw new Error(`Fallo en Ventas. Base: ${salesRow[4]}, IVA: ${salesRow[5]}, Total: ${salesRow[6]}`);
  }

  // --- TEST 2: Abonos (Refunds) - Resiliencia a signos mezclados ---
  // A veces los ERP mandan el total en positivo pero el impuesto en negativo.
  const refundRow = translateStelOrderRecord({
    id: 8,
    "full-reference": "REF00001",
    "payment-term-date": "2026-09-10T00:00:00+0000",
    amount: 50,
    "tax-total-amount": -10,
    paid: false
  }, "refunds");

  // El traductor DEBE forzar todo a negativo: Base -40, IVA -10, Total -50
  if (refundRow[4] !== -40 || refundRow[5] !== -10 || refundRow[6] !== -50 || refundRow[9] !== "NO") {
    throw new Error(`Fallo en Abonos. Base: ${refundRow[4]}, IVA: ${refundRow[5]}, Total: ${refundRow[6]}`);
  }

  // --- TEST 3: Gastos (Expenses) - Sin IVA ---
  const expenseRow = translateStelOrderRecord({
    id: 9,
    "full-reference": "TICKET-1",
    "payment-term-date": "2026-09-11T00:00:00+0000",
    amount: -15, // El proveedor lo manda en negativo
    paid: true
  }, "expenses");

  // El traductor DEBE purgar el IVA a 0, y poner la base igual al total en positivo.
  if (expenseRow[4] !== 15 || expenseRow[5] !== 0 || expenseRow[6] !== 15) {
    throw new Error(`Fallo en Gastos. Base: ${expenseRow[4]}, IVA: ${expenseRow[5]}, Total: ${expenseRow[6]}`);
  }

  console.log("✅ Quality Gate superado: El traductor matemático funciona perfectamente.");
  return true;
}

/** Verifica que todos los proveedores respeten el contrato mínimo del Core. */
function testProviderAdapterContract() {
  Object.values(PROVIDER_ADAPTERS).forEach(provider => {
    validateProviderAdapter_(provider);
  });
  const mockData = MOCK_PROVIDER.fetchData({ apiKey: "test", baseUrl: MOCK_PROVIDER.defaultBaseUrl });
  validateProviderData_(mockData);
  if (Object.keys(mockData).some(key => !["sales", "purchases", "refunds", "expenses"].includes(key))) {
    throw new Error("El proveedor Mock devolvió campos fuera del contrato.");
  }
  return true;
}