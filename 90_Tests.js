/**
 * 90_Tests.js
 * Smoke test ejecutable desde el editor Apps Script para validar la Capa Anticorrupción.
 */
function testTranslator() {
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

  // El traductor conserva el signo negativo y purga el IVA a 0.
  if (expenseRow[4] !== -15 || expenseRow[5] !== 0 || expenseRow[6] !== -15) {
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

function testEngineFormulaLocalization() {
  const formula = '=IFERROR(SUMIFS(Ventas!G3:G, Ventas!J3:J, "NO") + SUM(Bancos!C3:C), 0)';
  const spanishFormula = '=IFERROR(SUMIFS(Ventas!G3:G; Ventas!J3:J; "NO") + SUM(Bancos!C3:C); 0)';

  if (localizeEngineFormula_(formula, "es_ES") !== spanishFormula) {
    throw new Error("La fórmula del motor no se localizó correctamente para es_ES.");
  }
  if (localizeEngineFormula_(formula, "en_US") !== formula) {
    throw new Error("La fórmula US English no debe cambiar para en_US.");
  }
  return true;
}

function testDashboardDataLists() {
  const today = new Date(2026, 8, 7);
  const rows = [
    ["1", "F-003", "", "", "", "", 300, "", new Date(2026, 8, 10), "NO", "Proveedor C"],
    ["2", "F-001", "", "", "", "", 100, "", new Date(2026, 8, 1), "NO", "Cliente A"],
    ["3", "F-002", "", "", "", "", 200, "", new Date(2026, 8, 5), "NO", "Cliente B"],
    ["4", "F-004", "", "", "", "", 400, "", new Date(2026, 7, 30), "SÍ", "Cliente Pagado"]
  ];
  const overdue = selectDashboardDataListRows_(rows, "overdue", today);
  const upcoming = selectDashboardDataListRows_(rows, "upcoming", today);

  if (overdue.length !== 2 || overdue[0][0] !== "F-001" || overdue[1][0] !== "F-002") {
    throw new Error("La lista de clientes morosos no filtra u ordena correctamente.");
  }
  if (upcoming.length !== 3 || upcoming[0][0] !== "F-001" || upcoming[2][0] !== "F-003") {
    throw new Error("La lista de próximos pagos no filtra u ordena correctamente.");
  }
  return true;
}

function testLastSuccessfulSync() {
  const oldest = new Date(2026, 8, 6, 9, 0);
  const latest = new Date(2026, 8, 7, 10, 30);
  const rows = [
    [oldest, "OK", "Sincronización Mock", 1, 20, "[v1.0.0 | Prov: mock | User: old@example.com]"],
    [latest, "ERROR", "Sincronización Mock", 0, 20, "[v1.0.0 | Prov: mock | User: error@example.com]"],
    [latest, "OK", "Reparación", 0, 20, "[v1.0.0 | Prov: mock | User: repair@example.com]"],
    [latest, "OK", "Sincronización Mock", 1, 20, "[v1.0.0 | Prov: mock | User: latest@example.com]"]
  ];
  const lastSync = selectLastSuccessfulSync_(rows);
  if (!lastSync || lastSync.row !== 5 || lastSync.timestamp !== latest || lastSync.user !== "latest@example.com") {
    throw new Error("No se recuperó la última sincronización exitosa.");
  }
  return true;
}

/**
 * Función de diagnóstico para aislar el bug de inyección de fórmulas.
 * Ejecuta esto directamente desde el editor de Apps Script.
 */
function runFormulaTest() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("LAB_TEST");
  if (!sheet) {
    sheet = ss.insertSheet("LAB_TEST");
  }
  sheet.clear();

  const tests = [
    ["MÉTODO USADO", "IDIOMA CÓDIGO", "TEXTO INYECTADO", "RESULTADO (Debería dar 3)"],
    ["setFormula", "Inglés (;)", "=SUM(1; 2)", ""],
    ["setFormula", "Inglés (,)", "=SUM(1, 2)", ""],
    ["setFormula", "Complejo localizado", "=MAX(0; SUM(1; 2))", ""]
  ];

  // Pintamos la tabla visual
  sheet.getRange(1, 1, tests.length, 4).setValues(tests);

  sheet.getRange("D2").setFormula("=SUM(1; 2)");
  sheet.getRange("D3").setFormula("=SUM(1, 2)");
  sheet.getRange("D4").setFormula("=MAX(0; SUM(1; 2))");

  // Formato básico para verlo bien
  sheet.getRange("A1:D1").setFontWeight("bold");
  sheet.autoResizeColumns(1, 4);
}