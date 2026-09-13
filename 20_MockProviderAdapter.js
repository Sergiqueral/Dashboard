/**
 * 20_MockProviderAdapter.js
 * Nivel: Adaptadores (Infraestructura / Aplicación)
 * Responsabilidad: Adaptador Mock desacoplado para pruebas locales y cambio de proveedor.
 * Patrón: Namespace (IIFE) para aislar los datos semilla y utilidades de traducción del ámbito global.
 */

const MockProvider = (function () {
  const PROVIDER_ID = "MOCK_ERP";

  /**
   * PRIVADA: Genera semillas simuladas en memoria para las 4 colecciones financieras.
   */
  function fetchMockData_(credentials) {
    // --- SIMULADOR DE ERRORES ---
    if (credentials.apiKey === "error401") {
      throw new SystemError(
        "La petición HTTP respondió con estado 401. Unauthorized. API Key inválida o caducada.",
        ErrorCodes.AUTH,
        { status: 401 },
      );
    }
    if (credentials.apiKey === "timeout") {
      throw new SystemError(
        "Se agotó el presupuesto de ejecución HTTP. El servidor del ERP no responde.",
        ErrorCodes.TIMEOUT,
      );
    }

    return {
      sales: [
        {
          id: "MOCK-V-101",
          ref: "FAC-2026-001",
          fecha: "2026-09-01",
          concepto: "Venta Consultoría Mock",
          total: 1210.0,
          imp: 210.0,
          pagado: true,
          cliente: "Cliente Alfa S.L.",
        },
        {
          id: "MOCK-V-102",
          ref: "FAC-2026-002",
          fecha: "2026-09-03",
          concepto: "Suscripción Software",
          total: 100.0,
          imp: 0.0,
          pagado: false,
          cliente: "Beta Corp",
        },
      ].map((record) => translateMockRecord_(record, "sales")),

      purchases: [
        {
          id: "MOCK-C-501",
          ref: "PROV-881",
          fecha: "2026-09-02",
          concepto: "Compra Servidores Cloud",
          total: 500.0,
          imp: 100.0,
          pagado: true,
          cliente: "AWS Cloud",
        },
      ].map((record) => translateMockRecord_(record, "purchases")),

      refunds: [
        // Importes en positivo: la capa anticorrupción (Calculators) los convertirá a negativo automáticamente
        {
          id: "MOCK-A-001",
          ref: "ABO-001",
          fecha: "2026-09-04",
          concepto: "Abono por servicio no prestado",
          total: 121.0,
          imp: 21.0,
          pagado: true,
          cliente: "Cliente Alfa S.L.",
        },
      ].map((record) => translateMockRecord_(record, "refunds")),

      expenses: [
        {
          id: "MOCK-G-099",
          ref: "TICKET-44",
          fecha: "2026-09-05",
          concepto: "Taxi Reunión Cliente",
          total: 35.5,
          imp: 0,
          pagado: true,
          cliente: "Taxi Madrid",
        },
      ].map((record) => translateMockRecord_(record, "expenses")),
    };
  }

  /**
   * PRIVADA: Traduce el payload del Mock al esquema canónico del sistema.
   */
  function translateMockRecord_(record, kind) {
    const buildRecord = Converters.buildCanonicalRecord;

    return buildRecord(
      {
        id: record.id,
        reference: record.ref,
        date: record.fecha,
        concept: record.concepto,
        rawTotal: record.total,
        rawTax: record.imp,
        paymentDate: record.fecha,
        dueDate: record.fecha,
        isPaid: record.pagado,
        thirdParty: record.cliente,
        category: kind.toUpperCase(),
        status: "PROCESADO",
      },
      kind,
      PROVIDER_ID,
    );
  }

  // Exponemos ÚNICAMENTE el contrato público que espera el sistema (31_ProviderGateway.js)
  return Object.freeze({
    id: PROVIDER_ID,
    label: "ERP de Pruebas (Mock Local)",
    defaultBaseUrl: "https://mock.local/api/v1",
    apiKeyProperty: "MOCK_API_KEY",
    baseUrlProperty: "MOCK_BASE_URL",
    installation: Object.freeze({
      label: "Datos de ejemplo",
      description: "Crea una empresa demo para probar el sistema.",
      seedSampleData: true,
      syncImmediately: true,
      credentials: Object.freeze({
        apiKey: "DEMO-LOCAL",
        baseUrl: "https://mock.local/api/v1",
      }),
    }),
    testConnection: () => true, // Función anónima directa
    fetchData: fetchMockData_, // Referencia a nuestra función privada
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.MockProvider = MockProvider;
}
