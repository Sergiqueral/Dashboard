/**
 * ============================================================================
 * 90_DevTests.js
 * Nivel: Entorno de Desarrollo (Testing)
 * Responsabilidad: Batería de pruebas unitarias y de integración para validar
 * la resiliencia del Core, las conversiones y la lógica de negocio.
 *
 * USO: Ejecutar `runAllTests()` desde el editor de Google Apps Script.
 * ============================================================================
 */

const DevTests = (function() {

  // ==========================================================================
  // MOTOR DE ASERCIONES (Helpers)
  // ==========================================================================
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (!condition) {
      console.error(`❌ FALLO: ${message}`);
      failed++;
    } else {
      console.log(`✅ OK: ${message}`);
      passed++;
    }
  }

  function assertEqual(actual, expected, message) {
    assert(actual === expected, `${message} | Esperado: [${expected}] -> Obtenido: [${actual}]`);
  }

  // ==========================================================================
  // SUITE 1: CAPA ANTICORRUPCIÓN (Converters)
  // ==========================================================================
  function testConverters() {
    console.log("--- INICIANDO SUITE: Converters ---");

    if (typeof Converters === "undefined") {
      console.error("❌ Módulo Converters no encontrado.");
      return;
    }

    // Normalización de números
    assertEqual(Converters.normalizeNumber("12.50", 0), 12.5, "normalizeNumber procesa strings decimales.");
    assertEqual(Converters.normalizeNumber(null, 5), 5, "normalizeNumber aplica fallback ante nulos.");
    assertEqual(Converters.normalizeNumber("abc", 10), 10, "normalizeNumber aplica fallback ante NaN.");

    // Normalización de booleanos
    assertEqual(Converters.normalizeBoolean(true), "SÍ", "normalizeBoolean traduce true a 'SÍ'.");
    assertEqual(Converters.normalizeBoolean(0), "NO", "normalizeBoolean traduce falsy a 'NO'.");
  }

  // ==========================================================================
  // SUITE 2: LÓGICA DE NEGOCIO (Calculators)
  // ==========================================================================
  function testCalculators() {
    console.log("--- INICIANDO SUITE: Calculators ---");

    if (typeof Calculators === "undefined") {
      console.error("❌ Módulo Calculators no encontrado.");
      return;
    }

    // 1. Venta normal (Valores positivos)
    const sale = Calculators.calculateCanonicalFinancials(121, 21, "sales");
    assertEqual(sale.total, 121, "[Venta] Total correcto.");
    assertEqual(sale.tax, 21, "[Venta] IVA correcto.");
    assertEqual(sale.base, 100, "[Venta] Base calculada correctamente.");

    // 2. Abono/Devolución (Viene del ERP en positivo, debe forzarse a negativo)
    const refund = Calculators.calculateCanonicalFinancials(121, 21, "refunds");
    assertEqual(refund.total, -121, "[Abono] Total corregido a negativo.");
    assertEqual(refund.tax, -21, "[Abono] IVA corregido a negativo.");
    assertEqual(refund.base, -100, "[Abono] Base corregida a negativo.");

    // 3. Gastos (No desgranan IVA por defecto en este modelo)
    const expense = Calculators.calculateCanonicalFinancials(50, 10, "expenses");
    assertEqual(expense.total, 50, "[Gasto] Total mantenido.");
    assertEqual(expense.tax, 0, "[Gasto] IVA ignorado/puesto a cero.");
    assertEqual(expense.base, 50, "[Gasto] Base igual al total.");
  }

  // ==========================================================================
  // SUITE 3: ARQUITECTURA Y CATÁLOGOS
  // ==========================================================================
  function testArchitecture() {
    console.log("--- INICIANDO SUITE: Arquitectura ---");

    // Validar el catálogo del sistema
    if (typeof SystemDefinitions !== "undefined") {
      try {
        SystemDefinitions.validate();
        assert(true, "SystemDefinitions superó la validación estricta de estructura.");
      } catch (e) {
        assert(false, `SystemDefinitions falló la validación: ${e.message}`);
      }
    }

    // Validar que no hay IDs duplicados en SettingsLayout
    if (typeof SettingsLayout !== "undefined") {
      const ids = SettingsLayout.filter(s => s.type !== "header").map(s => s.id);
      const uniqueIds = new Set(ids);
      assertEqual(ids.length, uniqueIds.size, "SettingsLayout no tiene IDs de parámetros duplicados.");
    }

    // El modo de restablecimiento visual nunca puede generar escrituras de datos.
    if (typeof VisualCompiler !== "undefined" && typeof SystemDefinitions !== "undefined") {
      SystemDefinitions.getSystemSheetDefinitions().forEach((definition, index) => {
        const requests = VisualCompiler.buildConfiguredSheet(null, definition, {
          created: false,
          formatOnly: true,
          metadata: {
            sheetId: index + 1,
            index,
            maxRows: definition.rows,
            maxColumns: definition.columns,
            hidden: !definition.visible,
            hasFilter: false,
            hasSystemProtection: true
          }
        });

        const writesValues = requests.some(request =>
          Boolean(request.updateCells) ||
          Boolean(request.repeatCell && String(request.repeatCell.fields || "").split(",").includes("userEnteredValue"))
        );
        assert(!writesValues, `[${definition.name}] El restablecimiento de formato no escribe valores.`);
      });

      const fixedExpenses = SystemDefinitions.getSystemSheetByKey("fixed_expenses");
      const categoryColumnIndex = fixedExpenses.headers.indexOf("Categoría");
      const repairRequests = VisualCompiler.buildConfiguredSheet(null, fixedExpenses, {
        created: false,
        forceReconcile: true,
        seedSampleData: false,
        metadata: {
          sheetId: 999,
          index: fixedExpenses.order - 1,
          maxRows: fixedExpenses.rows,
          maxColumns: fixedExpenses.columns,
          hidden: !fixedExpenses.visible,
          hasFilter: true,
          hasSystemProtection: true
        }
      });
      const categoryValidation = repairRequests.find(request =>
        request.repeatCell &&
        request.repeatCell.fields === "dataValidation" &&
        request.repeatCell.range.startColumnIndex === categoryColumnIndex
      );
      assert(Boolean(categoryValidation), "La reparación actualiza el desplegable de categorías.");
      assert(
        !repairRequests.some(request => request.addBanding || request.addConditionalFormatRule),
        "La reparación no duplica bandas ni reglas condicionales existentes."
      );

      const totalColumnIndex = fixedExpenses.headers.indexOf("Importe Total");
      const repairedTotalFormula = repairRequests.find(request =>
        request.repeatCell &&
        request.repeatCell.fields === "userEnteredValue" &&
        request.repeatCell.range.startColumnIndex === totalColumnIndex
      );
      assert(Boolean(repairedTotalFormula), "La reparación repone las fórmulas de Importe Total.");
      assertEqual(
        repairedTotalFormula && repairedTotalFormula.repeatCell.cell.userEnteredValue.formulaValue,
        '=SI(CONTARA(A2:K2)=0;"";I2*(1+J2-K2))',
        "La fórmula de Importe Total usa funciones y separadores en español."
      );

      const periodicityColumnIndex = fixedExpenses.headers.indexOf("Periodicidad");
      const periodicityValidationRequest = repairRequests.find(request =>
        request.repeatCell &&
        request.repeatCell.fields === "dataValidation" &&
        request.repeatCell.range.startColumnIndex === periodicityColumnIndex
      );
      const periodicityOptions = periodicityValidationRequest
        ? periodicityValidationRequest.repeatCell.cell.dataValidation.condition.values.map(value => value.userEnteredValue)
        : [];
      assertEqual(
        JSON.stringify(periodicityOptions),
        JSON.stringify(SystemDefinitions.valueCatalogs.periodicities),
        "El desplegable de periodicidad reutiliza el catálogo común e incluye Bimestral."
      );

      if (typeof CashflowMatrix !== "undefined") {
        assert(CashflowMatrix.isChargeMonth("Bimestral", "Enero", new Date(2026, 2, 1)), "Una periodicidad bimestral iniciada en enero se aplica en marzo.");
        assert(!CashflowMatrix.isChargeMonth("Bimestral", "Enero", new Date(2026, 1, 1)), "Una periodicidad bimestral iniciada en enero no se aplica en febrero.");

        const receipts = new Array(12).fill(100);
        const payments = new Array(12).fill(-40);
        const balances = CashflowMatrix.buildBalanceSeries(receipts, payments, 1, 200);
        assertEqual(balances.openingBalance[1], 140, "El saldo inicial del mes actual se reconstruye desde el saldo bancario real.");
        assertEqual(balances.closingBalance[0], 140, "El cierre de un mes coincide con la apertura del siguiente.");
        assertEqual(balances.openingBalance[2], 200, "La previsión del mes siguiente parte del cierre real del mes actual.");
        assertEqual(balances.closingBalance[2], 260, "El saldo previsto suma cobros y pagos con su signo.");
      }

      const recurringIncome = SystemDefinitions.getSystemSheetByKey("recurring_income");
      const recurringCategoryColumnIndex = recurringIncome.headers.indexOf("Categoría");
      const recurringRepairRequests = VisualCompiler.buildConfiguredSheet(null, recurringIncome, {
        created: false,
        forceReconcile: true,
        seedSampleData: false,
        metadata: {
          sheetId: 998,
          index: recurringIncome.order - 1,
          maxRows: recurringIncome.rows,
          maxColumns: recurringIncome.columns,
          hidden: !recurringIncome.visible,
          hasFilter: true,
          hasSystemProtection: true
        }
      });
      const recurringCategoryValidation = recurringRepairRequests.find(request =>
        request.repeatCell &&
        request.repeatCell.fields === "dataValidation" &&
        request.repeatCell.range.startColumnIndex === recurringCategoryColumnIndex
      );
      const fixedCategoryOptions = categoryValidation.repeatCell.cell.dataValidation.condition.values
        .map(value => value.userEnteredValue);
      const recurringCategoryOptions = recurringCategoryValidation.repeatCell.cell.dataValidation.condition.values
        .map(value => value.userEnteredValue);
      assert(recurringCategoryOptions.includes("Suscripciones"), "Ingresos recurrentes incluye su categoría Suscripciones.");
      assert(recurringCategoryOptions.includes("Contratos de Mantenimiento"), "Ingresos recurrentes incluye Contratos de Mantenimiento.");
      assert(
        JSON.stringify(fixedCategoryOptions) !== JSON.stringify(recurringCategoryOptions),
        "Gastos fijos e ingresos recurrentes usan catálogos de categorías distintos."
      );

      [
        { key: "fixed_expenses", header: "Forma de Pago" },
        { key: "recurring_income", header: "Forma de Cobro" }
      ].forEach(({ key, header }) => {
        const definition = SystemDefinitions.getSystemSheetByKey(key);
        const methodColumnIndex = definition.headers.indexOf(header);
        const requests = VisualCompiler.buildConfiguredSheet(null, definition, {
          created: false,
          forceReconcile: true,
          seedSampleData: false,
          metadata: {
            sheetId: 999,
            index: definition.order - 1,
            maxRows: definition.rows,
            maxColumns: definition.columns,
            hidden: !definition.visible,
            hasFilter: true,
            hasSystemProtection: true
          }
        });
        const methodValidation = requests.find(request =>
          request.repeatCell &&
          request.repeatCell.fields === "dataValidation" &&
          request.repeatCell.range.startColumnIndex === methodColumnIndex
        );
        const validation = methodValidation && methodValidation.repeatCell.cell.dataValidation;
        const actualOptions = validation
          ? validation.condition.values.map(value => value.userEnteredValue)
          : [];

        assert(Boolean(validation && validation.strict), `[${definition.name}] ${header} usa una lista cerrada.`);
        assertEqual(
          JSON.stringify(actualOptions),
          JSON.stringify(SystemDefinitions.valueCatalogs.paymentMethods),
          `[${definition.name}] ${header} reutiliza el catálogo común.`
        );
        assert(
          MasterSeeds[key].every(seed => SystemDefinitions.valueCatalogs.paymentMethods.includes(seed[methodColumnIndex])),
          `[${definition.name}] Las formas de pago/cobro demo pertenecen al catálogo común.`
        );

        const bankAccountColumnIndex = definition.headers.indexOf("Cuenta Bancaria");
        const bankAccountValidationRequest = requests.find(request =>
          request.repeatCell &&
          request.repeatCell.fields === "dataValidation" &&
          request.repeatCell.range.startColumnIndex === bankAccountColumnIndex
        );
        const bankAccountValidation = bankAccountValidationRequest &&
          bankAccountValidationRequest.repeatCell.cell.dataValidation;
        const bankNames = MasterSeeds.banks.map(seed => seed[1]);

        assertEqual(definition.headers.indexOf("Descripción"), -1, `[${definition.name}] Ya no contiene la columna Descripción.`);
        assert(Boolean(bankAccountValidation && bankAccountValidation.strict), `[${definition.name}] Cuenta Bancaria usa una lista cerrada.`);
        assertEqual(
          bankAccountValidation && bankAccountValidation.condition.values[0].userEnteredValue,
          "='Bancos'!$B$2:$B",
          `[${definition.name}] Cuenta Bancaria se alimenta desde la hoja Bancos.`
        );
        assert(
          MasterSeeds[key].every(seed => bankNames.includes(seed[bankAccountColumnIndex])),
          `[${definition.name}] Las cuentas bancarias demo existen en la hoja Bancos.`
        );
      });
    }

    if (typeof Engine !== "undefined" && typeof DashboardLayout !== "undefined") {
      const metricIds = Engine.metrics.map(metric => metric.id);
      assertEqual(metricIds.length, new Set(metricIds).size, "El motor no contiene IDs de métricas duplicados.");

      const unknownWidgetMetrics = [];
      DashboardLayout.widgets.forEach(widget => {
        [widget.metricId]
          .concat((widget.components || []).map(component => component.metricId))
          .concat((widget.rows || []).map(row => row.metricId))
          .filter(Boolean)
          .forEach(metricId => {
            if (!Engine.getById(metricId)) unknownWidgetMetrics.push(metricId);
          });
      });
      assertEqual(
        JSON.stringify(unknownWidgetMetrics),
        JSON.stringify([]),
        "Todos los widgets referencian métricas declaradas en el motor."
      );

      [
        "GASTOS_FIJOS_MES_OPERATIVO",
        "INGRESOS_FIJOS_MES_OPERATIVO",
        "RETENCIONES_IRPF_MES"
      ].forEach(metricId => {
        const formula = Engine.getById(metricId).formula;
        assert(formula.includes('"Bimestral"'), `[${metricId}] contempla periodicidad bimestral.`);
        assert(formula.includes('"Bienal"'), `[${metricId}] contempla periodicidad bienal.`);
      });

      [
        "INICIO_EJERCICIO",
        "AJUSTE_EXISTENCIAS_EJERCICIO",
        "LIQUIDEZ_TOTAL",
        "COBERTURA_ESTRUCTURA",
        "COBERTURA_DEUDAS"
      ].forEach(metricId => {
        assert(Boolean(Engine.getById(metricId)), `La métrica ampliada ${metricId} está declarada.`);
      });

      const annualCashflow = DashboardLayout.widgets.find(widget =>
        widget.type === DashboardLayout.types.MATRIX_GRID
      );
      assertEqual(annualCashflow.timeAxis.months, 12, "El widget de flujo de caja muestra los 12 meses del año.");
      assertEqual(annualCashflow.rows.length, 4, "El widget de flujo de caja contiene cuatro líneas contables.");
      assertEqual(annualCashflow.labelWidth + annualCashflow.totalWidth + annualCashflow.timeAxis.months * 2, 30, "El flujo anual ocupa las 30 columnas útiles del dashboard predeterminado.");
    }
  }

  // ==========================================================================
  // SUITE 4: CONTRATOS DE ADAPTADORES (ProviderGateway)
  // ==========================================================================
  function testProviderContracts() {
    console.log("--- INICIANDO SUITE: Provider Contracts ---");

    if (typeof ProviderGateway === "undefined") {
      console.error("❌ Módulo ProviderGateway no encontrado.");
      return;
    }

    const adapters = ProviderGateway.getProviders();
    assert(adapters.length > 0, "Hay al menos un adaptador registrado en el Gateway.");
    const installationOptions = ProviderGateway.getInstallationOptions();
    assertEqual(installationOptions.length, adapters.length, "Todos los proveedores registrados aparecen en el instalador.");
    assertEqual(
      new Set(installationOptions.map(option => option.mode)).size,
      installationOptions.length,
      "Los modos de instalación no contienen identificadores duplicados."
    );

    adapters.forEach(provider => {
      assert(typeof provider.id === "string", `[${provider.id}] Tiene la propiedad 'id'.`);
      assert(typeof provider.label === "string", `[${provider.id}] Tiene la propiedad 'label'.`);
      assert(typeof provider.fetchData === "function", `[${provider.id}] Implementa 'fetchData()'.`);
      assert(typeof provider.testConnection === "function", `[${provider.id}] Implementa 'testConnection()'.`);
      assert(
        installationOptions.some(option => option.providerId === provider.id),
        `[${provider.id}] Tiene una opción de instalación generada automáticamente.`
      );
    });
  }

  // ==========================================================================
  // EJECUTOR PRINCIPAL (Test Runner)
  // ==========================================================================
  function runAll() {
    console.log("🚀 INICIANDO BATERÍA DE PRUEBAS DEL SISTEMA...");
    passed = 0;
    failed = 0;
    const startTime = Date.now();

    try {
      testConverters();
      testCalculators();
      testArchitecture();
      testProviderContracts();
    } catch (error) {
      console.error("🔥 EXCEPCIÓN NO CONTROLADA EN LOS TESTS:", error);
    }

    const duration = Date.now() - startTime;
    console.log("==================================================");
    console.log(`🏁 PRUEBAS FINALIZADAS EN ${duration}ms`);
    console.log(`✅ SUPERADAS: ${passed}`);

    if (failed > 0) {
      console.error(`❌ FALLIDAS: ${failed}`);
    } else {
      console.log("🏆 TODAS LAS PRUEBAS SUPERADAS CON ÉXITO.");
    }
    console.log("==================================================");
  }

  return Object.freeze({
    runAll
  });
})();

// ============================================================================
// FUNCIONES GLOBALES DE EJECUCIÓN (Para lanzar desde el Editor de Apps Script)
// ============================================================================

/**
 * ▶️ EJECUTA ESTA FUNCIÓN DESDE EL EDITOR PARA PASAR LOS TESTS UNITARIOS
 */
function runAllTests() {
  DevTests.runAll();
}

/**
 * ▶️ Función de diagnóstico para aislar el bug de inyección de fórmulas.
 * Ejecuta esto directamente desde el editor de Apps Script.
 * Escribe físicamente en la hoja de cálculo.
 */
function runFormulaDiagnostic() {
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

  // Inyectamos las fórmulas
  sheet.getRange("D2").setFormula("=SUM(1; 2)");
  sheet.getRange("D3").setFormula("=SUM(1, 2)");
  sheet.getRange("D4").setFormula("=MAX(0; SUM(1; 2))");

  // Formato básico para verlo bien
  sheet.getRange("A1:D1").setFontWeight("bold");
  sheet.autoResizeColumns(1, 4);

  SpreadsheetApp.getUi().alert("Diagnóstico completado", "Revisa la pestaña 'LAB_TEST'.", SpreadsheetApp.getUi().ButtonSet.OK);
}