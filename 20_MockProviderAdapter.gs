/**
 * 22_MockProviderAdapter.js
 * Adaptador Mock desacoplado para pruebas locales y cambio de proveedor.
 */

const MOCK_PROVIDER = Object.freeze({
  id: "MOCK_ERP",
  label: "ERP de Pruebas (Mock Local)",
  defaultBaseUrl: "https://mock.local/api/v1",
  apiKeyProperty: "MOCK_API_KEY",
  baseUrlProperty: "MOCK_BASE_URL",
  testConnection: () => ({ ok: true, message: "Conexión Mock validada." }),
  fetchData: fetchMockMvpData
});

/** Genera semillas simuladas en memoria para las 4 colecciones financieras. */
function fetchMockMvpData(credentials) {

  // --- SIMULADOR DE ERRORES ---
  if (credentials.apiKey === "error401") {
    throw new Error("La petición HTTP respondió con estado 401. Unauthorized. API Key inválida o caducada.");
  }
  if (credentials.apiKey === "timeout") {
    throw new Error("Se agotó el presupuesto de ejecución HTTP. El servidor del ERP no responde.");
  }

  return {
    sales: [
      { id: "MOCK-V-101", ref: "FAC-2026-001", fecha: "2026-09-01", concepto: "Venta Consultoría Mock", total: 1210.00, imp: 210.00, pagado: true, cliente: "Cliente Alfa S.L." },
      { id: "MOCK-V-102", ref: "FAC-2026-002", fecha: "2026-09-03", concepto: "Suscripción Software", total: 100.00, imp: 0.00, pagado: false, cliente: "Beta Corp" }
    ].map(record => translateMockRecord(record, "sales")),

    purchases: [
      { id: "MOCK-C-501", ref: "PROV-881", fecha: "2026-09-02", concepto: "Compra Servidores Cloud", total: 500.00, imp: 100.00, pagado: true, cliente: "AWS Cloud" }
    ].map(record => translateMockRecord(record, "purchases")),

    refunds: [
      // Importes en positivo: la capa anticorrupción los convertirá a negativo automáticamente
      { id: "MOCK-A-001", ref: "ABO-001", fecha: "2026-09-04", concepto: "Abono por servicio no prestado", total: 121.00, imp: 21.00, pagado: true, cliente: "Cliente Alfa S.L." }
    ].map(record => translateMockRecord(record, "refunds")),

    expenses: [
      { id: "MOCK-G-099", ref: "TICKET-44", fecha: "2026-09-05", concepto: "Taxi Reunión Cliente", total: 35.50, imp: 0, pagado: true, cliente: "Taxi Madrid" }
    ].map(record => translateMockRecord(record, "expenses")),

    totalRecords: 5
  };
}

/** Traduce el payload del Mock al esquema canónico del sistema. */
function translateMockRecord(record, kind) {
  const rawTotal = Math.abs(normalizeMvpNumber(record.total, 0));
  const rawTax = kind === "expenses" ? 0 : Math.abs(normalizeMvpNumber(record.imp, 0));
  const rawBase = kind === "expenses" ? rawTotal : rawTotal - rawTax;
  const sign = kind === "refunds" ? -1 : 1;

  return [
    String(record.id || ""),
    String(record.ref || ""),
    normalizeMvpDate(record.fecha),
    String(record.concepto || ""),
    rawBase * sign,
    rawTax * sign,
    rawTotal * sign,
    normalizeMvpDate(record.fecha),
    normalizeMvpDate(record.fecha),
    record.pagado ? "SÍ" : "NO",
    String(record.cliente || ""),
    kind.toUpperCase(),
    "PROCESADO",
    "MOCK_ERP"
  ];
}