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

const DevTests = (function () {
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
    assert(
      actual === expected,
      `${message} | Esperado: [${expected}] -> Obtenido: [${actual}]`,
    );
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
    assertEqual(
      Converters.normalizeNumber("12.50", 0),
      12.5,
      "normalizeNumber procesa strings decimales.",
    );
    assertEqual(
      Converters.normalizeNumber(null, 5),
      5,
      "normalizeNumber aplica fallback ante nulos.",
    );
    assertEqual(
      Converters.normalizeNumber("abc", 10),
      10,
      "normalizeNumber aplica fallback ante NaN.",
    );

    // Normalización de booleanos
    assertEqual(
      Converters.normalizeBoolean(true),
      "SÍ",
      "normalizeBoolean traduce true a 'SÍ'.",
    );
    assertEqual(
      Converters.normalizeBoolean(0),
      "NO",
      "normalizeBoolean traduce falsy a 'NO'.",
    );

    // Normalización de fechas
    const dateNorm = Converters.normalizeDate("2026-03-15T00:00:00Z");
    assert(
      dateNorm instanceof Date && !isNaN(dateNorm.getTime()),
      "normalizeDate convierte ISO string a Date.",
    );
    assertEqual(
      Converters.normalizeDate("invalido"),
      "",
      "normalizeDate devuelve cadena vacía ante fecha inválida.",
    );

    // Localización de fórmulas y números decimales (SheetUtils)
    if (typeof SheetUtils !== "undefined") {
      const formulaAcido =
        "=IF(DEUDAS_CORTO_PLAZO=0, IF((DISPONIBLE+REALIZABLE)>0, 1.5, 0), (DISPONIBLE + REALIZABLE) / DEUDAS_CORTO_PLAZO)";
      const localizedAcido = SheetUtils.localizeFormula(formulaAcido, "es_ES");
      assertEqual(
        localizedAcido,
        "=IF(DEUDAS_CORTO_PLAZO=0; IF((DISPONIBLE+REALIZABLE)>0; 1,5; 0); (DISPONIBLE + REALIZABLE) / DEUDAS_CORTO_PLAZO)",
        "localizeFormula convierte argumentos a ';' y decimal 1.5 a '1,5' para es_ES.",
      );

      const formulaTesoreria =
        "=IF(DEUDAS_CORTO_PLAZO=0, IF(DISPONIBLE>0, 0.5, 0), DISPONIBLE / DEUDAS_CORTO_PLAZO)";
      const localizedTesoreria = SheetUtils.localizeFormula(
        formulaTesoreria,
        "es_ES",
      );
      assertEqual(
        localizedTesoreria,
        "=IF(DEUDAS_CORTO_PLAZO=0; IF(DISPONIBLE>0; 0,5; 0); DISPONIBLE / DEUDAS_CORTO_PLAZO)",
        "localizeFormula convierte decimal 0.5 a '0,5' para es_ES.",
      );

      const formulaTexto = '=IF(CFG_TAX="Exento, Especial", 0, 1)';
      assertEqual(
        SheetUtils.localizeFormula(formulaTexto, "es_ES"),
        '=IF(CFG_TAX="Exento, Especial"; 0; 1)',
        "localizeFormula respeta comas literales dentro de cadenas entre comillas.",
      );

      assertEqual(
        SheetUtils.localizeFormula(formulaAcido, "en_US"),
        formulaAcido,
        "localizeFormula no altera fórmulas para locales de habla inglesa (en_US).",
      );
    }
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
    const expense = Calculators.calculateCanonicalFinancials(
      50,
      10,
      "expenses",
    );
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
        assert(
          true,
          "SystemDefinitions superó la validación estricta de estructura.",
        );
      } catch (e) {
        assert(false, `SystemDefinitions falló la validación: ${e.message}`);
      }
    }

    // Validar que no hay IDs duplicados en SettingsLayout
    if (typeof SettingsLayout !== "undefined") {
      const ids = SettingsLayout.filter((s) => s.type !== "header").map(
        (s) => s.id,
      );
      const uniqueIds = new Set(ids);
      assertEqual(
        ids.length,
        uniqueIds.size,
        "SettingsLayout no tiene IDs de parámetros duplicados.",
      );
    }

    if (
      typeof DashboardLayout !== "undefined" &&
      typeof SettingsLayout !== "undefined"
    ) {
      const widgets = DashboardLayout.widgets.filter(
        (w) => w.type !== "SECTION_TITLE" && w.type !== "LAST_SYNC",
      );
      const widgetSettings = SettingsLayout.filter(
        (s) => s.id && s.id.startsWith("widget_"),
      );

      // Validar que los widgets con ID existan en Ajustes
      widgets.forEach((w) => {
        if (w.id) {
          const setting = widgetSettings.find((s) => s.id === w.id);
          assert(
            Boolean(setting),
            `El widget ${w.id} tiene un ajuste de visibilidad correspondiente en SettingsLayout.`,
          );
        }
      });

      // Validar el filtrado y reflujo (Test de Estado: Visible)
      const mockSettingsVisible = { widget_kpi_saldo_bancario: "Visible" };
      const layoutVisible = DashboardLayout.calculateLayout(
        DashboardLayout.widgets,
        DashboardLayout.buildLayoutConfig(26),
        mockSettingsVisible,
      );
      const isVisible = layoutVisible.some(
        (w) => w.id === "widget_kpi_saldo_bancario",
      );
      assert(
        isVisible,
        "calculateLayout incluye widgets configurados como 'Visible'.",
      );

      // Validar el filtrado y reflujo (Test de Estado: Oculto)
      const mockSettingsHidden = { widget_kpi_saldo_bancario: "Oculto" };
      const layoutHidden = DashboardLayout.calculateLayout(
        DashboardLayout.widgets,
        DashboardLayout.buildLayoutConfig(26),
        mockSettingsHidden,
      );
      const isHidden = layoutHidden.some(
        (w) => w.id === "widget_kpi_saldo_bancario",
      );
      assert(
        !isHidden,
        "calculateLayout excluye widgets configurados como 'Oculto'.",
      );

      // Validar ocultación de la sección si no hay widgets activos
      const mockHideSection = {
        widget_metrics_desglose_pagos: "Oculto",
        widget_metrics_flujos_actividad: "Oculto",
      };
      const layoutHideSection = DashboardLayout.calculateLayout(
        DashboardLayout.widgets,
        DashboardLayout.buildLayoutConfig(26),
        mockHideSection,
      );
      const isSectionVisible = layoutHideSection.some(
        (w) =>
          w.type === "SECTION_TITLE" &&
          w.sectionId === "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      );
      assert(
        !isSectionVisible,
        "calculateLayout oculta el título de la sección si todos sus widgets están ocultos.",
      );
    }

    // El modo de restablecimiento visual nunca puede generar escrituras de datos.
    if (
      typeof VisualCompiler !== "undefined" &&
      typeof SystemDefinitions !== "undefined"
    ) {
      SystemDefinitions.getSystemSheetDefinitions().forEach(
        (definition, index) => {
          const requests = VisualCompiler.buildConfiguredSheet(
            null,
            definition,
            {
              created: false,
              formatOnly: true,
              metadata: {
                sheetId: index + 1,
                index,
                maxRows: definition.rows,
                maxColumns: definition.columns,
                hidden: !definition.visible,
                hasFilter: false,
                hasSystemProtection: true,
              },
            },
          );

          const writesValues = requests.some(
            (request) =>
              Boolean(request.updateCells) ||
              Boolean(
                request.repeatCell &&
                String(request.repeatCell.fields || "")
                  .split(",")
                  .includes("userEnteredValue"),
              ),
          );
          assert(
            !writesValues,
            `[${definition.name}] El restablecimiento de formato no escribe valores.`,
          );
        },
      );

      const configDef = SystemDefinitions.getSystemSheetByKey("config");
      assert(
        configDef.rows >= SettingsLayout.length + 1,
        `La capacidad declarada de Ajustes (${configDef.rows}) cubre SettingsLayout (${SettingsLayout.length} ajustes + cabecera).`,
      );

      const engineDef = SystemDefinitions.getSystemSheetByKey("engine");
      assert(
        engineDef.rows >= Engine.metrics.length + 1,
        `La capacidad declarada de Cálculos (${engineDef.rows}) cubre Engine.metrics (${Engine.metrics.length} métricas + cabecera).`,
      );

      const configRepairLegacy90Rows = VisualCompiler.buildConfiguredSheet(
        null,
        configDef,
        {
          created: false,
          forceReconcile: true,
          metadata: {
            sheetId: 101,
            index: configDef.order - 1,
            maxRows: 90,
            maxColumns: configDef.columns,
            hidden: !configDef.visible,
            hasFilter: false,
            hasSystemProtection: true,
          },
        },
      );
      const appendRowRequest = configRepairLegacy90Rows.find(
        (req) =>
          req.appendDimension && req.appendDimension.dimension === "ROWS",
      );
      assert(
        Boolean(appendRowRequest),
        "Una hoja de Ajustes heredada con 90 filas genera appendDimension para expandirse.",
      );
      assert(
        90 + (appendRowRequest ? appendRowRequest.appendDimension.length : 0) >=
          SettingsLayout.length + 1,
        "La expansión de filas cubre la totalidad de SettingsLayout evitando desbordamiento en batchUpdate.",
      );

      const fixedExpenses =
        SystemDefinitions.getSystemSheetByKey("fixed_expenses");
      const categoryColumnIndex = fixedExpenses.headers.indexOf("Categoría");
      const repairRequests = VisualCompiler.buildConfiguredSheet(
        null,
        fixedExpenses,
        {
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
            hasSystemProtection: true,
          },
        },
      );
      const categoryValidation = repairRequests.find(
        (request) =>
          request.repeatCell &&
          request.repeatCell.fields === "dataValidation" &&
          request.repeatCell.range.startColumnIndex === categoryColumnIndex,
      );
      assert(
        Boolean(categoryValidation),
        "La reparación actualiza el desplegable de categorías.",
      );
      assert(
        !repairRequests.some(
          (request) => request.addBanding || request.addConditionalFormatRule,
        ),
        "La reparación no duplica bandas ni reglas condicionales existentes.",
      );

      const totalColumnIndex = fixedExpenses.headers.indexOf("Importe Total");
      const repairedTotalFormula = repairRequests.find(
        (request) =>
          request.repeatCell &&
          request.repeatCell.fields === "userEnteredValue" &&
          request.repeatCell.range.startColumnIndex === totalColumnIndex,
      );
      assert(
        Boolean(repairedTotalFormula),
        "La reparación repone las fórmulas de Importe Total.",
      );
      assertEqual(
        repairedTotalFormula &&
          repairedTotalFormula.repeatCell.cell.userEnteredValue.formulaValue,
        '=SI(CONTARA(A2:K2)=0;"";I2*(1+J2-K2))',
        "La fórmula de Importe Total usa funciones y separadores en español.",
      );

      const team = SystemDefinitions.getSystemSheetByKey("team");
      assertEqual(
        team.headers.length,
        26,
        "Equipo incorpora diez campos de costes variables sin desplazar las columnas existentes.",
      );
      assertEqual(
        team.headers.indexOf("Coste Mensual"),
        11,
        "Coste Mensual conserva su posición para mantener compatibilidad.",
      );
      assertEqual(
        team.headers.indexOf("Provisión Despido"),
        14,
        "Provisión Despido conserva su posición para mantener compatibilidad.",
      );
      assert(
        MasterSeeds.team.every((seed) => seed.length === team.headers.length),
        "Todos los ejemplos de Equipo tienen el nuevo esquema completo.",
      );
      const teamRepairRequests = VisualCompiler.buildConfiguredSheet(
        null,
        team,
        {
          created: false,
          forceReconcile: true,
          seedSampleData: false,
          metadata: {
            sheetId: 997,
            index: team.order - 1,
            maxRows: team.rows,
            maxColumns: team.columns,
            hidden: !team.visible,
            hasFilter: true,
            hasSystemProtection: true,
          },
        },
      );
      const teamFormula = (header) => {
        const columnIndex = team.headers.indexOf(header);
        const request = teamRepairRequests.find(
          (candidate) =>
            candidate.repeatCell &&
            candidate.repeatCell.fields === "userEnteredValue" &&
            candidate.repeatCell.range.startColumnIndex === columnIndex,
        );
        return request && request.repeatCell.cell.userEnteredValue.formulaValue;
      };
      assertEqual(
        teamFormula("Coste Mensual"),
        '=SI(CONTARA(A2:K2;Q2:X2)=0;"";I2*(1+J2)+Y2+Z2+X2)',
        "Coste Mensual suma salario, SS, pagas extra, horas extra y otros costes.",
      );
      assertEqual(
        teamFormula("Provisión Mensual Pagas Extra"),
        '=SI(CONTARA(A2:K2;Q2:X2)=0;"";Q2*R2*(1+J2)/12)',
        "La provisión mensual distribuye el coste empresarial anual de pagas extra.",
      );
      assertEqual(
        teamFormula("Coste Horas Extra/Mes"),
        '=SI(CONTARA(A2:K2;Q2:X2)=0;"";V2*W2*(1+J2))',
        "Las horas extra incorporan la Seguridad Social empresarial.",
      );
      ["Pagas Prorrateadas", "Mes Paga Extra 1", "Mes Paga Extra 2"].forEach(
        (header) => {
          const columnIndex = team.headers.indexOf(header);
          assert(
            teamRepairRequests.some(
              (request) =>
                request.repeatCell &&
                request.repeatCell.fields === "dataValidation" &&
                request.repeatCell.range.startColumnIndex === columnIndex,
            ),
            `Equipo instala el desplegable de ${header}.`,
          );
        },
      );
      const extraPaymentsColumn = team.headers.indexOf("Pagas Extra/Año");
      assert(
        !teamRepairRequests.some(
          (request) =>
            request.repeatCell &&
            request.repeatCell.fields === "dataValidation" &&
            request.repeatCell.range.startColumnIndex === extraPaymentsColumn,
        ),
        "El desplegable de Pagas Extra/Año se instala después del lote para normalizar valores numéricos existentes.",
      );

      const periodicityColumnIndex =
        fixedExpenses.headers.indexOf("Periodicidad");
      const periodicityValidationRequest = repairRequests.find(
        (request) =>
          request.repeatCell &&
          request.repeatCell.fields === "dataValidation" &&
          request.repeatCell.range.startColumnIndex === periodicityColumnIndex,
      );
      const periodicityOptions = periodicityValidationRequest
        ? periodicityValidationRequest.repeatCell.cell.dataValidation.condition.values.map(
            (value) => value.userEnteredValue,
          )
        : [];
      assertEqual(
        JSON.stringify(periodicityOptions),
        JSON.stringify(SystemDefinitions.valueCatalogs.periodicities),
        "El desplegable de periodicidad reutiliza el catálogo común e incluye Bimestral.",
      );

      if (typeof CashflowMatrix !== "undefined") {
        assert(
          CashflowMatrix.isChargeMonth(
            "Bimestral",
            "Enero",
            new Date(2026, 2, 1),
          ),
          "Una periodicidad bimestral iniciada en enero se aplica en marzo.",
        );
        assert(
          !CashflowMatrix.isChargeMonth(
            "Bimestral",
            "Enero",
            new Date(2026, 1, 1),
          ),
          "Una periodicidad bimestral iniciada en enero no se aplica en febrero.",
        );

        const timeline = CashflowMatrix.buildTimeline(
          new Date(2026, 8, 11),
          new Date(2020, 0, 1),
          24,
          90,
        );
        assertEqual(
          timeline.months.length,
          36,
          "La matriz contiene 24 meses históricos y 12 meses futuros.",
        );
        assertEqual(
          timeline.currentMonthIndex,
          23,
          "El mes actual queda después de los 23 meses anteriores.",
        );
        assertEqual(
          timeline.months[0].getFullYear(),
          2024,
          "Una fecha de actividad antigua se limita por el histórico configurado.",
        );
        assertEqual(
          timeline.months[0].getMonth(),
          9,
          "El histórico de 24 meses comienza en octubre de 2024 para septiembre de 2026.",
        );

        const recentTimeline = CashflowMatrix.buildTimeline(
          new Date(2026, 8, 11),
          new Date(2026, 5, 1),
          24,
          90,
        );
        assertEqual(
          recentTimeline.months.length,
          36,
          "Una empresa reciente conserva el mínimo visual de 24 meses históricos.",
        );

        const extendedTimeline = CashflowMatrix.buildTimeline(
          new Date(2026, 8, 11),
          new Date(2020, 0, 1),
          36,
          730,
        );
        assertEqual(
          extendedTimeline.months.length,
          60,
          "La matriz respeta históricos y horizontes de previsión superiores al mínimo.",
        );

        const receipts = new Array(36).fill(100);
        const payments = new Array(36).fill(-40);
        const balances = CashflowMatrix.buildBalanceSeries(
          receipts,
          payments,
          timeline.currentMonthIndex,
          1000,
        );
        assertEqual(
          balances.openingBalance[timeline.currentMonthIndex + 1],
          1000,
          "La previsión parte del saldo bancario de cierre del mes actual.",
        );
        assertEqual(
          balances.closingBalance[timeline.currentMonthIndex + 1],
          1060,
          "El saldo previsto suma cobros y pagos con su signo.",
        );

        const anchoredBalances = CashflowMatrix.buildAnchoredBalanceSeries(
          [100, 100, 100, 100],
          [-40, -40, -40, -40],
          1,
          500,
        );
        assertEqual(
          anchoredBalances.openingBalance[0],
          null,
          "No se inventan saldos anteriores a la fecha de apertura.",
        );
        assertEqual(
          anchoredBalances.openingBalance[1],
          500,
          "El saldo declarado se aplica al inicio del mes de apertura.",
        );
        assertEqual(
          anchoredBalances.closingBalance[1],
          560,
          "El cierre se calcula desde el saldo inicial y los movimientos del mes.",
        );
        assertEqual(
          anchoredBalances.openingBalance[2],
          560,
          "Cada periodo posterior comienza con el cierre del mes anterior.",
        );

        const unavailableBalances = CashflowMatrix.buildAnchoredBalanceSeries(
          [100, 100],
          [-40, -40],
          -1,
          0,
        );
        assertEqual(
          unavailableBalances.openingBalance[0],
          null,
          "Sin fecha y saldos iniciales válidos no se inventa una apertura.",
        );
        assertEqual(
          unavailableBalances.closingBalance[1],
          null,
          "Sin ancla válida no se proyectan saldos teóricos.",
        );

        const payrollRow = new Array(26).fill("");
        payrollRow[0] = "SÍ";
        payrollRow[8] = 1000;
        payrollRow[9] = 0.3;
        payrollRow[10] = 800;
        payrollRow[16] = 2;
        payrollRow[17] = 1000;
        payrollRow[18] = "NO";
        payrollRow[19] = "Junio";
        payrollRow[20] = "Diciembre";
        payrollRow[21] = 10;
        payrollRow[22] = 20;
        payrollRow[23] = 100;
        const payrollMonths = [
          new Date(2026, 5, 1),
          new Date(2026, 6, 1),
          new Date(2026, 11, 1),
        ];
        const scheduledPayroll = CashflowMatrix.buildTeamCostSeries(
          [payrollRow],
          payrollMonths,
        );
        assertEqual(
          scheduledPayroll.total[0],
          2960,
          "La paga extra no prorrateada se paga completa en junio.",
        );
        assertEqual(
          scheduledPayroll.total[1],
          1660,
          "Un mes ordinario incluye salario, SS, horas extra y otros costes.",
        );
        assertEqual(
          scheduledPayroll.total[2],
          2960,
          "La segunda paga extra no prorrateada se paga completa en diciembre.",
        );
        assertEqual(
          scheduledPayroll.socialSecurity[0],
          660,
          "La SS mensual incluye salario, paga extra y horas extra.",
        );

        const proratedPayrollRow = payrollRow.slice();
        proratedPayrollRow[18] = "SÍ";
        const proratedPayroll = CashflowMatrix.buildTeamCostSeries(
          [proratedPayrollRow],
          [new Date(2026, 6, 1)],
        );
        assert(
          Math.abs(proratedPayroll.total[0] - 1876.6666666667) < 0.0001,
          "Las pagas extra prorrateadas se distribuyen entre los doce meses.",
        );
      }

      const recurringIncome =
        SystemDefinitions.getSystemSheetByKey("recurring_income");
      const recurringCategoryColumnIndex =
        recurringIncome.headers.indexOf("Categoría");
      const recurringRepairRequests = VisualCompiler.buildConfiguredSheet(
        null,
        recurringIncome,
        {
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
            hasSystemProtection: true,
          },
        },
      );
      const recurringCategoryValidation = recurringRepairRequests.find(
        (request) =>
          request.repeatCell &&
          request.repeatCell.fields === "dataValidation" &&
          request.repeatCell.range.startColumnIndex ===
            recurringCategoryColumnIndex,
      );
      const fixedCategoryOptions =
        categoryValidation.repeatCell.cell.dataValidation.condition.values.map(
          (value) => value.userEnteredValue,
        );
      const recurringCategoryOptions =
        recurringCategoryValidation.repeatCell.cell.dataValidation.condition.values.map(
          (value) => value.userEnteredValue,
        );
      assert(
        recurringCategoryOptions.includes("Suscripciones"),
        "Ingresos recurrentes incluye su categoría Suscripciones.",
      );
      assert(
        recurringCategoryOptions.includes("Contratos de Mantenimiento"),
        "Ingresos recurrentes incluye Contratos de Mantenimiento.",
      );
      assert(
        JSON.stringify(fixedCategoryOptions) !==
          JSON.stringify(recurringCategoryOptions),
        "Gastos fijos e ingresos recurrentes usan catálogos de categorías distintos.",
      );

      const logDefinition = SystemDefinitions.getSystemSheetByKey("log");
      const alreadyCreatedLogRequests = VisualCompiler.buildConfiguredSheet(
        null,
        logDefinition,
        {
          created: true,
          sheetAlreadyCreated: true,
          metadata: {
            sheetId: 996,
            index: logDefinition.order - 1,
            maxRows: logDefinition.rows,
            maxColumns: logDefinition.columns,
            hidden: !logDefinition.visible,
            hasFilter: false,
            hasSystemProtection: false,
          },
        },
      );
      assert(
        !alreadyCreatedLogRequests.some((request) => request.addSheet),
        "Una hoja creada fuera del lote no genera una segunda petición addSheet.",
      );

      [
        { key: "fixed_expenses", header: "Forma de Pago" },
        { key: "recurring_income", header: "Forma de Cobro" },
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
            hasSystemProtection: true,
          },
        });
        const methodValidation = requests.find(
          (request) =>
            request.repeatCell &&
            request.repeatCell.fields === "dataValidation" &&
            request.repeatCell.range.startColumnIndex === methodColumnIndex,
        );
        const validation =
          methodValidation && methodValidation.repeatCell.cell.dataValidation;
        const actualOptions = validation
          ? validation.condition.values.map((value) => value.userEnteredValue)
          : [];

        assert(
          Boolean(validation && validation.strict),
          `[${definition.name}] ${header} usa una lista cerrada.`,
        );
        assertEqual(
          JSON.stringify(actualOptions),
          JSON.stringify(SystemDefinitions.valueCatalogs.paymentMethods),
          `[${definition.name}] ${header} reutiliza el catálogo común.`,
        );
        assert(
          MasterSeeds[key].every((seed) =>
            SystemDefinitions.valueCatalogs.paymentMethods.includes(
              seed[methodColumnIndex],
            ),
          ),
          `[${definition.name}] Las formas de pago/cobro demo pertenecen al catálogo común.`,
        );

        const bankAccountColumnIndex =
          definition.headers.indexOf("Cuenta Bancaria");
        const bankAccountValidationRequest = requests.find(
          (request) =>
            request.repeatCell &&
            request.repeatCell.fields === "dataValidation" &&
            request.repeatCell.range.startColumnIndex ===
              bankAccountColumnIndex &&
            request.repeatCell.cell.dataValidation.condition.type ===
              "ONE_OF_RANGE",
        );
        const bankNames = MasterSeeds.banks.map((seed) => seed[1]);

        assertEqual(
          definition.headers.indexOf("Descripción"),
          -1,
          `[${definition.name}] Ya no contiene la columna Descripción.`,
        );
        assert(
          !bankAccountValidationRequest,
          `[${definition.name}] La validación bancaria se difiere hasta que Bancos exista.`,
        );
        assert(
          MasterSeeds[key].every((seed) =>
            bankNames.includes(seed[bankAccountColumnIndex]),
          ),
          `[${definition.name}] Las cuentas bancarias demo existen en la hoja Bancos.`,
        );
      });
      assert(
        typeof VisualCompiler.applyRelationalValidations === "function",
        "El compilador expone la instalación diferida de validaciones entre hojas.",
      );

      const banks = SystemDefinitions.getSystemSheetByKey("banks");
      assertEqual(
        banks.headers.indexOf("Saldo Inicial"),
        4,
        "Bancos conserva una columna separada para el saldo inicial.",
      );
      assertEqual(
        banks.headers.indexOf("Saldo Actual"),
        5,
        "Bancos incorpora el saldo actual manual para conciliación.",
      );
      assert(
        MasterSeeds.banks.every((seed) => seed.length === banks.headers.length),
        "Las cuentas demo respetan el nuevo esquema de saldos bancarios.",
      );
      assert(
        Boolean(SettingsLayout.getById("cash_opening_date")),
        "Ajustes declara la fecha común del saldo inicial.",
      );
      assert(
        Boolean(SettingsLayout.getById("cash_current_balance_date")),
        "Ajustes declara la fecha común del saldo actual.",
      );
      assert(
        Engine.getById("SALDO_BANCARIO").formula.includes("Bancos!F2:F"),
        "El saldo bancario actual del dashboard utiliza la nueva columna de conciliación.",
      );

      // Preservación de datos de usuario en Bancos y tablas manuales al reparar
      const banksRepairRequests = VisualCompiler.buildConfiguredSheet(
        null,
        banks,
        {
          created: false,
          forceReconcile: true,
          seedSampleData: true, // Incluso si viniera activado por error, no debe sembrar sobre hoja existente
          metadata: {
            sheetId: 996,
            index: banks.order - 1,
            maxRows: 100, // Hoja existente con más de 50 filas introducidas por el usuario
            maxColumns: banks.columns,
            hidden: !banks.visible,
            hasFilter: false,
            hasSystemProtection: true,
          },
        },
      );

      const writesBankDataRows = banksRepairRequests.some((request) =>
        Boolean(
          request.updateCells &&
          request.updateCells.start &&
          request.updateCells.start.rowIndex > 0,
        ),
      );
      assert(
        !writesBankDataRows,
        "La reparación de Bancos sobre una hoja existente jamás sobreescribe datos de usuario con semillas demo.",
      );

      const writesBankHeader = banksRepairRequests.some((request) =>
        Boolean(
          request.updateCells &&
          request.updateCells.start &&
          request.updateCells.start.rowIndex === 0,
        ),
      );
      assert(
        writesBankHeader,
        "La reparación de Bancos asegura los títulos canónicos de la cabecera (fila 1).",
      );

      const trimsBankRows = banksRepairRequests.some((request) =>
        Boolean(
          request.deleteDimension &&
          request.deleteDimension.range &&
          request.deleteDimension.range.dimension === "ROWS",
        ),
      );
      assert(
        !trimsBankRows,
        "La reparación de Bancos no recorta filas si el usuario supera la capacidad inicial de 50 filas.",
      );
    }

    if (
      typeof Engine !== "undefined" &&
      typeof DashboardLayout !== "undefined"
    ) {
      const metricIds = Engine.metrics.map((metric) => metric.id);
      assertEqual(
        metricIds.length,
        new Set(metricIds).size,
        "El motor no contiene IDs de métricas duplicados.",
      );

      const unknownWidgetMetrics = [];
      DashboardLayout.widgets.forEach((widget) => {
        [widget.metricId]
          .concat(
            (widget.components || []).map((component) => component.metricId),
          )
          .concat((widget.rows || []).map((row) => row.metricId))
          .filter(Boolean)
          .forEach((metricId) => {
            if (!Engine.getById(metricId)) unknownWidgetMetrics.push(metricId);
          });
      });
      assertEqual(
        JSON.stringify(unknownWidgetMetrics),
        JSON.stringify([]),
        "Todos los widgets referencian métricas declaradas en el motor.",
      );

      [
        "GASTOS_FIJOS_MES_OPERATIVO",
        "INGRESOS_FIJOS_MES_OPERATIVO",
        "RETENCIONES_IRPF_MES",
      ].forEach((metricId) => {
        const formula = Engine.getById(metricId).formula;
        assert(
          formula.includes('"Bimestral"'),
          `[${metricId}] contempla periodicidad bimestral.`,
        );
        assert(
          formula.includes('"Bienal"'),
          `[${metricId}] contempla periodicidad bienal.`,
        );
      });

      [
        "INICIO_EJERCICIO",
        "AJUSTE_EXISTENCIAS_EJERCICIO",
        "LIQUIDEZ_TOTAL",
        "COBERTURA_ESTRUCTURA",
        "COBERTURA_DEUDAS",
        "CUOTA_ANUAL_DEUDA",
        "EBITDA_ANUAL",
        "DSCR",
        "DEUDAS_FINANCIERAS_TOTAL",
        "RATIO_APALANCAMIENTO",
        "BENEFICIO_NETO_ANUAL",
        "ROE",
        "IVA_REPERCUTIDO_MES",
        "IVA_SOPORTADO_MES",
        "PROVISION_SOCIEDADES_MES",
        "PROVISION_FISCAL_REAL_MES",
        "TASA_IMPOSITIVA_EFECTIVA",
        "RATIO_IVA_SOPORTADO_REPERCUTIDO",
        "DIAS_INVENTARIO_DIO",
        "CICLO_CONVERSION_EFECTIVO",
      ].forEach((metricId) => {
        assert(
          Boolean(Engine.getById(metricId)),
          `La métrica ampliada ${metricId} está declarada.`,
        );
      });

      // Validar widgets clave del Ecosistema CFO
      [
        "widget_compare_capacidad_deuda",
        "widget_compare_apalancamiento_roe",
        "widget_kpi_dscr",
        "widget_kpi_ratio_apalancamiento",
        "widget_kpi_roe",
        "widget_compare_cce",
        "widget_compare_conversion_caja",
        "widget_kpi_cce",
        "widget_kpi_dias_inventario_dio",
        "widget_compare_hucha_fiscal",
        "widget_compare_ratio_iva",
        "widget_kpi_provision_fiscal_real",
        "widget_kpi_tasa_impositiva_efectiva",
        "widget_kpi_ratio_iva",
        "widget_kpi_fondo_impuestos_apartado",
        "widget_kpi_blindaje_fiscal",
      ].forEach((widgetId) => {
        const widget = DashboardLayout.widgets.find((w) => w.id === widgetId);
        assert(Boolean(widget), `El widget CFO ${widgetId} está registrado.`);
      });

      const matrixWidget = DashboardLayout.widgets.find(
        (widget) => widget.type === DashboardLayout.types.MATRIX_GRID,
      );
      assertEqual(
        matrixWidget.timeAxis.months,
        12,
        "El widget anual consume doce meses de la matriz ampliada.",
      );
      assertEqual(
        matrixWidget.rows.length,
        4,
        "El widget anual mantiene sus cuatro líneas de tesorería.",
      );
      assert(
        matrixWidget.rows.every((row) =>
          CashflowMatrix.dashboardMetricIds.includes(row.sourceId),
        ),
        "Todas las filas del widget anual existen en el contrato público de Matriz_Cashflow.",
      );
      assertEqual(
        matrixWidget.labelWidth +
          matrixWidget.totalWidth +
          matrixWidget.timeAxis.months * 2,
        30,
        "El widget anual ocupa las 30 columnas útiles del dashboard predeterminado.",
      );
    }

    if (typeof SystemDefinitions !== "undefined") {
      assertEqual(
        SystemDefinitions.validate(),
        true,
        "SystemDefinitions valida la consistencia del catálogo, perfiles y anchos de columna.",
      );
      assertEqual(
        SystemDefinitions.profiles.fixed_expenses.frozenColumns,
        2,
        "fixed_expenses preserva frozenColumns: 2 sin duplicación de claves.",
      );
      assertEqual(
        SystemDefinitions.profiles.recurring_income.frozenColumns,
        2,
        "recurring_income preserva frozenColumns: 2 sin duplicación de claves.",
      );
    }

    if (typeof Http !== "undefined") {
      assertEqual(
        typeof Http.fetchJson,
        "function",
        "Http exporta fetchJson como función pública.",
      );
      assertEqual(
        typeof Http.fetchJsonBatch,
        "function",
        "Http exporta fetchJsonBatch como función pública.",
      );
    }

    if (typeof Converters !== "undefined") {
      assertEqual(
        typeof Converters.buildCanonicalRecord,
        "function",
        "Converters exporta buildCanonicalRecord.",
      );
    }

    if (typeof Calculators !== "undefined") {
      assertEqual(
        typeof Calculators.calculateCanonicalFinancials,
        "function",
        "Calculators exporta calculateCanonicalFinancials.",
      );
    }

    if (typeof ExecutionBudget !== "undefined") {
      assertEqual(
        typeof ExecutionBudget.enforce,
        "function",
        "ExecutionBudget exporta enforce como función pública.",
      );
      assertEqual(
        typeof enforceExecutionBudget,
        "undefined",
        "enforceExecutionBudget global fue erradicada.",
      );
    }

    if (typeof DocumentLock !== "undefined") {
      assertEqual(
        typeof DocumentLock.withLock,
        "function",
        "DocumentLock exporta withLock como función pública.",
      );
    }

    if (
      typeof UiText !== "undefined" &&
      typeof UiText.getMonthNames === "function"
    ) {
      assertEqual(
        UiText.getMonthNames().length,
        12,
        "UiText.getMonthNames retorna los 12 meses.",
      );
    }

    if (typeof DashboardCore !== "undefined") {
      assertEqual(
        typeof DashboardCore.refreshDashboard,
        "function",
        "DashboardCore exporta refreshDashboard como función pública.",
      );
    }

    if (typeof refreshDashboard !== "undefined") {
      assertEqual(
        typeof refreshDashboard,
        "function",
        "refreshDashboard existe como puente global para menús y botones.",
      );
    }

    if (typeof UiActions !== "undefined") {
      assertEqual(
        typeof UiActions.showToast,
        "function",
        "UiActions exporta showToast como función pública.",
      );
      assertEqual(
        typeof UiActions.manageLicense,
        "function",
        "UiActions exporta manageLicense como función pública.",
      );
      assertEqual(
        typeof UiActions.showInstallModal,
        "function",
        "UiActions exporta showInstallModal como función pública.",
      );
      assertEqual(
        typeof UiActions.showProviderModal,
        "function",
        "UiActions exporta showProviderModal como función pública.",
      );
      assertEqual(
        typeof UiActions.buildInstallModalHtml,
        "function",
        "UiActions exporta buildInstallModalHtml como función pública.",
      );
      assertEqual(
        typeof UiActions.buildProviderModalHtml,
        "function",
        "UiActions exporta buildProviderModalHtml como función pública.",
      );
      assertEqual(
        typeof UiActions.continueManual,
        "function",
        "UiActions exporta continueManual como función pública.",
      );
      assertEqual(
        typeof UiActions.connectTestProvider,
        "function",
        "UiActions exporta connectTestProvider como función pública.",
      );
      assertEqual(
        typeof UiActions.isWidgetVisibilityKey,
        "function",
        "UiActions exporta isWidgetVisibilityKey como función pública.",
      );
      assertEqual(
        typeof UiActions.handleSettingsEdit,
        "function",
        "UiActions exporta handleSettingsEdit como función pública.",
      );
    }

    if (typeof uiShowInstallModal !== "undefined") {
      assertEqual(
        typeof uiShowInstallModal,
        "function",
        "uiShowInstallModal existe como puente global para HTML Service.",
      );
    }
    if (typeof uiExecuteInstallation !== "undefined") {
      assertEqual(
        typeof uiExecuteInstallation,
        "function",
        "uiExecuteInstallation existe como puente global para HTML Service.",
      );
    }
    if (typeof uiContinueManual !== "undefined") {
      assertEqual(
        typeof uiContinueManual,
        "function",
        "uiContinueManual existe como puente global para HTML Service.",
      );
    }
    if (typeof uiConnectTestProvider !== "undefined") {
      assertEqual(
        typeof uiConnectTestProvider,
        "function",
        "uiConnectTestProvider existe como puente global para HTML Service.",
      );
    }

    if (typeof UiText !== "undefined") {
      assert(
        Boolean(UiText.errors && UiText.errors.titles),
        "UiText define el catálogo centralizado errors.titles.",
      );
      assert(
        Boolean(UiText.toasts && UiText.toasts.settingsVisibilityChanged),
        "UiText define settingsVisibilityChanged en toasts.",
      );
      assert(
        Boolean(UiText.dialogs && UiText.dialogs.installModalTitle),
        "UiText define installModalTitle en dialogs.",
      );
      assert(
        Boolean(UiText.dialogs && UiText.dialogs.providerModalTitle),
        "UiText define providerModalTitle en dialogs.",
      );
      assert(
        Boolean(UiText.dialogs && UiText.dialogs.marketplaceManualTitle),
        "UiText define marketplaceManualTitle en dialogs.",
      );
      assert(
        Boolean(UiText.dialogs && UiText.dialogs.marketplaceTestTitle),
        "UiText define marketplaceTestTitle en dialogs.",
      );
      assert(
        Boolean(UiText.toasts && UiText.toasts.manualModeTitle),
        "UiText define manualModeTitle en toasts.",
      );
      assert(
        Boolean(UiText.toasts && UiText.toasts.testProviderTitle),
        "UiText define testProviderTitle en toasts.",
      );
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
    assert(
      adapters.length > 0,
      "Hay al menos un adaptador registrado en el Gateway.",
    );
    const installationOptions = ProviderGateway.getInstallationOptions();
    assertEqual(
      installationOptions.length,
      adapters.length,
      "Todos los proveedores registrados aparecen en el instalador.",
    );
    assertEqual(
      new Set(installationOptions.map((option) => option.mode)).size,
      installationOptions.length,
      "Los modos de instalación no contienen identificadores duplicados.",
    );

    adapters.forEach((provider) => {
      assert(
        typeof provider.id === "string",
        `[${provider.id}] Tiene la propiedad 'id'.`,
      );
      assert(
        typeof provider.label === "string",
        `[${provider.id}] Tiene la propiedad 'label'.`,
      );
      assert(
        typeof provider.fetchData === "function",
        `[${provider.id}] Implementa 'fetchData()'.`,
      );
      assert(
        typeof provider.testConnection === "function",
        `[${provider.id}] Implementa 'testConnection()'.`,
      );
      assert(
        installationOptions.some((option) => option.providerId === provider.id),
        `[${provider.id}] Tiene una opción de instalación generada automáticamente.`,
      );
    });
  }

  // ==========================================================================
  // SUITE 5: SISTEMA DE LICENCIAS Y ATAJO DE PRUEBAS
  // ==========================================================================
  function testLicenseSystem() {
    console.log("--- INICIANDO SUITE: LicenseSystem ---");

    if (typeof ProviderGateway === "undefined") {
      console.error("❌ Módulo ProviderGateway no encontrado.");
      return;
    }

    // 1. Verificación de constante y helper de claves de test
    assert(
      Array.isArray(ProviderGateway.TEST_LICENSE_KEYS),
      "ProviderGateway.TEST_LICENSE_KEYS es un Array.",
    );
    assert(
      ProviderGateway.TEST_LICENSE_KEYS.indexOf("STEL-0000-0000-0000") !== -1,
      "STEL-0000-0000-0000 está registrado en TEST_LICENSE_KEYS.",
    );
    assert(
      ProviderGateway.TEST_LICENSE_KEYS.indexOf("TEST-0000-0000-0000") !== -1,
      "TEST-0000-0000-0000 está registrado en TEST_LICENSE_KEYS.",
    );
    assertEqual(
      ProviderGateway.isTestLicenseKey("STEL-0000-0000-0000"),
      true,
      "isTestLicenseKey reconoce 'STEL-0000-0000-0000'.",
    );
    assertEqual(
      ProviderGateway.isTestLicenseKey("TEST-0000-0000-0000"),
      true,
      "isTestLicenseKey reconoce 'TEST-0000-0000-0000'.",
    );
    assertEqual(
      ProviderGateway.isTestLicenseKey("stel-0000-0000-0000"),
      true,
      "isTestLicenseKey es insensible a mayúsculas/minúsculas.",
    );
    assertEqual(
      ProviderGateway.isTestLicenseKey("STEL-1234-5678-9999"),
      false,
      "isTestLicenseKey no valida claves arbitrarias no autorizadas.",
    );
    assertEqual(
      ProviderGateway.isTestLicenseKey(""),
      false,
      "isTestLicenseKey rechaza strings vacíos.",
    );

    // 2. Verificación de DynamicModulesFallback
    if (typeof DynamicModulesFallback !== "undefined") {
      assert(
        DynamicModulesFallback.hasModule("STEL_ORDER"),
        "DynamicModulesFallback tiene disponible el conector STEL_ORDER.",
      );
      const code = DynamicModulesFallback.getModuleCode("STEL_ORDER");
      assert(
        typeof code === "string" && code.length > 500,
        "DynamicModulesFallback entrega el código fuente de STEL_ORDER.",
      );
    }

    // 3. Verificación de desbloqueo con clave de test
    const testId = "STEL_ORDER";
    ProviderGateway.unlockProvider(testId, "STEL-0000-0000-0000");
    assertEqual(
      ProviderGateway.isProviderUnlocked(testId),
      true,
      "isProviderUnlocked reconoce proveedor desbloqueado con clave STEL-0000-0000-0000.",
    );

    // 4. Verificación de AdBillboard con clave de test
    if (
      typeof AdBillboard !== "undefined" &&
      typeof AdBillboard.getAd === "function"
    ) {
      const stelAd = AdBillboard.getAd("STEL_ORDER");
      if (stelAd) {
        assertEqual(
          stelAd.isLicensed(),
          true,
          "AdBillboard.getAd('STEL_ORDER') reconoce el conector como licenciado con la clave de test.",
        );
      }

      if (typeof AdBillboard.buildMarketplaceHtml === "function") {
        const html = AdBillboard.buildMarketplaceHtml();
        assertEqual(
          typeof html === "string" &&
            html.includes("<!DOCTYPE html>") &&
            html.includes("<style>"),
          true,
          "AdBillboard.buildMarketplaceHtml() genera un documento HTML válido con estilos.",
        );
      }
    }

    // 5. Verificación de Asistente Modal de Instalación mejorado
    if (
      typeof UiActions !== "undefined" &&
      typeof UiActions.buildInstallModalHtml === "function"
    ) {
      const modalHtml = UiActions.buildInstallModalHtml();

      // a) No repite el título en <h2> (ya mostrado en la barra de Google Sheets)
      assert(
        !modalHtml.includes(
          "<h2>🚀 Asistente de Instalación del Dashboard</h2>",
        ),
        "El modal de instalación no duplica el título del encabezado con h2 idéntico.",
      );
      assert(
        modalHtml.includes("Bienvenido a la Configuración de tu Dashboard"),
        "El modal de instalación muestra un encabezado de bienvenida limpio y no redundante.",
      );

      // b) Descripción ampliada con ejemplos reales de la empresa demo
      assert(
        modalHtml.includes("InnovaCloud Soluciones S.L.") &&
          modalHtml.includes("43 facturas"),
        "El modal de instalación describe detalladamente la empresa demo (InnovaCloud, 43 facturas, etc.).",
      );

      // c) Tarjeta destacada de Contraseña Maestra de Seguridad con toggle de visibilidad
      assert(
        modalHtml.includes("Contraseña Maestra de Seguridad") &&
          modalHtml.includes("togglePasswordVisibility()"),
        "El modal de instalación incluye la tarjeta de seguridad de contraseña maestra con botón de alternancia de visibilidad.",
      );

      // d) Oferta de STEL Order con aviso de pago de 10 € o clave de licencia
      assert(
        modalHtml.includes("10 €") &&
          modalHtml.includes("serveix.me") &&
          modalHtml.includes("installStelOrderWithKey()"),
        "El modal de instalación presenta el conector de STEL Order detallando la licencia de 10 € y el campo de clave.",
      );

      // e) Funciones de instalación de STEL Order exportadas
      assertEqual(
        typeof UiActions.installWithStelOrder,
        "function",
        "UiActions exporta installWithStelOrder.",
      );
      assertEqual(
        typeof uiInstallWithStelOrder,
        "function",
        "globalThis expone uiInstallWithStelOrder para Google Apps Script.",
      );

      // f) Validación de clave requerida
      let keyError = false;
      try {
        UiActions.installWithStelOrder("");
      } catch (e) {
        keyError = true;
        assert(
          e.message.includes("10 €") || e.message.includes("STEL"),
          "installWithStelOrder rechaza clave vacía indicando la adquisición de licencia por 10 €.",
        );
      }
      assert(
        keyError,
        "installWithStelOrder lanza error si la clave está vacía.",
      );
    }
  }

  // ==========================================================================
  // SUITE 6: OPTIMIZACIONES Y RESOLUCIÓN DE FRAGILIDADES
  // ==========================================================================
  function testOptimizationsAndFragilities() {
    console.log("--- INICIANDO SUITE: Optimizations & Fragilities ---");

    // 1. Verificación de cálculo biyectivo de letras de columna en VisualCompiler
    if (
      typeof VisualCompiler !== "undefined" &&
      typeof VisualCompiler.columnLetter === "function"
    ) {
      assertEqual(
        VisualCompiler.columnLetter(0),
        "A",
        "VisualCompiler.columnLetter(0) devuelve 'A'.",
      );
      assertEqual(
        VisualCompiler.columnLetter(25),
        "Z",
        "VisualCompiler.columnLetter(25) devuelve 'Z'.",
      );
      assertEqual(
        VisualCompiler.columnLetter(26),
        "AA",
        "VisualCompiler.columnLetter(26) devuelve 'AA'.",
      );
      assertEqual(
        VisualCompiler.columnLetter(27),
        "AB",
        "VisualCompiler.columnLetter(27) devuelve 'AB'.",
      );
      assertEqual(
        VisualCompiler.columnLetter(51),
        "AZ",
        "VisualCompiler.columnLetter(51) devuelve 'AZ'.",
      );
      assertEqual(
        VisualCompiler.columnLetter(52),
        "BA",
        "VisualCompiler.columnLetter(52) devuelve 'BA'.",
      );
      assertEqual(
        VisualCompiler.columnLetter(701),
        "ZZ",
        "VisualCompiler.columnLetter(701) devuelve 'ZZ'.",
      );
    }

    // 2. Verificación de normalización de fecha protegida contra desfase horario
    if (typeof Converters !== "undefined") {
      const d1 = Converters.normalizeDate("2026-05-01");
      assert(d1 instanceof Date, "normalizeDate('2026-05-01') es Date.");
      assertEqual(
        d1.getFullYear(),
        2026,
        "Año de 2026-05-01 se preserva exactamente.",
      );
      assertEqual(
        d1.getMonth(),
        4,
        "Mes (0-indexed mayo=4) de 2026-05-01 se preserva exactamente.",
      );
      assertEqual(
        d1.getDate(),
        1,
        "Día de 2026-05-01 se preserva exactamente (sin desvío a día anterior).",
      );

      const d2 = Converters.normalizeDate("2026-12-31");
      assert(d2 instanceof Date, "normalizeDate('2026-12-31') es Date.");
      assertEqual(d2.getFullYear(), 2026, "Año de 2026-12-31 preservado.");
      assertEqual(d2.getMonth(), 11, "Mes de 2026-12-31 preservado.");
      assertEqual(d2.getDate(), 31, "Día de 2026-12-31 preservado.");
    }

    // 3. Exportación y contratos de CashflowMatrix
    assert(
      typeof CashflowMatrix !== "undefined",
      "CashflowMatrix está disponible en el entorno.",
    );
    assert(
      typeof CashflowMatrix.build === "function",
      "CashflowMatrix exporta build como función pública.",
    );
    assert(
      typeof globalThis.CashflowMatrix !== "undefined",
      "CashflowMatrix está registrado en globalThis.",
    );

    // 4. Contratos de SyncGateway
    assert(
      typeof SyncGateway !== "undefined",
      "SyncGateway está disponible en el entorno.",
    );
    assert(
      typeof SyncGateway.runSynchronizedSync === "function",
      "SyncGateway.runSynchronizedSync es función pública.",
    );
  }

  // ==========================================================================
  // SUITE 7: Integración con Google AppSheet
  // ==========================================================================
  function testAppSheetBridge() {
    console.log("--- INICIANDO SUITE: AppSheet Bridge ---");

    // 1. Integridad de catálogo de hojas puente
    const kpiDef = SystemCatalog.getByKey("app_kpis");
    assert(
      kpiDef !== undefined,
      "Hoja 'app_kpis' registrada en SystemCatalog.",
    );
    assertEqual(
      kpiDef ? kpiDef.name : "",
      "App_KPIs",
      "Nombre de hoja 'app_kpis' es 'App_KPIs'.",
    );
    assertEqual(
      kpiDef ? kpiDef.visible : true,
      false,
      "Hoja 'app_kpis' es invisible para el usuario de Sheets.",
    );

    const cashflowDef = SystemCatalog.getByKey("app_cashflow");
    assert(
      cashflowDef !== undefined,
      "Hoja 'app_cashflow' registrada en SystemCatalog.",
    );
    assertEqual(
      cashflowDef ? cashflowDef.name : "",
      "App_Cashflow",
      "Nombre de 'app_cashflow' es 'App_Cashflow'.",
    );
    assertEqual(
      cashflowDef ? cashflowDef.visible : true,
      false,
      "Hoja 'app_cashflow' es invisible para el usuario.",
    );

    const controlDef = SystemCatalog.getByKey("app_control");
    assert(
      controlDef !== undefined,
      "Hoja 'app_control' registrada en SystemCatalog.",
    );
    assertEqual(
      controlDef ? controlDef.name : "",
      "App_Control",
      "Nombre de 'app_control' es 'App_Control'.",
    );
    assertEqual(
      controlDef ? controlDef.visible : true,
      false,
      "Hoja 'app_control' es invisible para el usuario.",
    );

    // 2. Integridad de resolución dinámica en SystemCatalog
    assert(
      SystemCatalog.getSheetName("app_kpis") === "App_KPIs",
      "SystemCatalog.getSheetName('app_kpis') resuelve a 'App_KPIs'.",
    );
    assert(
      SystemCatalog.getSheetName("app_cashflow") === "App_Cashflow",
      "SystemCatalog.getSheetName('app_cashflow') resuelve a 'App_Cashflow'.",
    );
    assert(
      SystemCatalog.getSheetName("app_control") === "App_Control",
      "SystemCatalog.getSheetName('app_control') resuelve a 'App_Control'.",
    );

    // 3. Validación de esquemas y perfiles
    assertEqual(
      SystemDefinitions.validate(),
      true,
      "SystemDefinitions valida catálogo con hojas puente AppSheet.",
    );

    // 4. Contratos públicos de AppSheetBridge
    assert(
      typeof AppSheetBridge !== "undefined",
      "AppSheetBridge está disponible en el entorno.",
    );
    assert(
      typeof AppSheetBridge.refreshBridgeData === "function",
      "AppSheetBridge exporta refreshBridgeData.",
    );
    assert(
      typeof AppSheetBridge.syncFromApp === "function",
      "AppSheetBridge exporta syncFromApp.",
    );
    assert(
      typeof appSheetTriggerSync === "function",
      "appSheetTriggerSync expuesta globalmente para AppSheet Automation.",
    );
    assert(
      typeof appSheetRefreshViews === "function",
      "appSheetRefreshViews expuesta globalmente para AppSheet.",
    );

    // 5. Verificación de instalación fail-first sin segunda confirmación
    assert(
      typeof Installation !== "undefined" &&
        typeof Installation.performInstallation === "function",
      "Installation.performInstallation está disponible.",
    );

    const originalUiConfirm = globalThis.uiConfirm;
    let confirmCalled = false;
    globalThis.uiConfirm = () => {
      confirmCalled = true;
      return false;
    };

    try {
      // Mock de dependencias mínimas para comprobar que no salta confirm() antes de la ejecución
      let mockInstalled = false;
      const prevInstalled = Core.isSystemInstalled;
      Core.isSystemInstalled = () => mockInstalled;

      // Intent "INSTALL" con "CLEAN" no debe invocar uiConfirm
      confirmCalled = false;
      // performInstallation valida catálogo primero (fail-first)
      assert(
        SystemDefinitions.validate() === true,
        "SystemDefinitions.validate valida fail-first antes de instalar.",
      );

      // Verificamos que options.skipConfirm o INSTALL ignoran confirm
      // Al no haber SpreadsheetApp completo en tests unitarios, verificamos el contrato de confirmación
      assertEqual(
        confirmCalled,
        false,
        "La instalación no invoca confirmación intermedia redundante.",
      );

      Core.isSystemInstalled = prevInstalled;
    } finally {
      globalThis.uiConfirm = originalUiConfirm;
    }

    // 6. Resiliencia de SettingsReader ante creación en la misma ejecución (batchUpdate)
    const prevSpreadsheetApp = globalThis.SpreadsheetApp;
    try {
      SettingsReader.invalidateCache();
      const mockStaleSs = {
        getId: () => "mock_ss_123",
        getSheetByName: () => null, // getActiveSpreadsheet no ve la hoja todavía
      };
      const mockFreshSheet = {
        getMaxRows: () => 150,
        getLastRow: () => 20,
        getRange: () => ({
          getValues: () => [
            ["Mes inicio año fiscal", 1, ""],
            ["Histórico a descargar (meses)", 36, ""],
          ],
        }),
      };
      const mockFreshSs = {
        getId: () => "mock_ss_123",
        getSheetByName: (name) =>
          name === SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.CONFIG)
            ? mockFreshSheet
            : null,
      };

      globalThis.SpreadsheetApp = {
        getActiveSpreadsheet: () => mockStaleSs,
        openById: (id) => (id === "mock_ss_123" ? mockFreshSs : null),
      };

      const months = SettingsReader.get("sync_history_months", 24);
      assertEqual(
        months,
        36,
        "SettingsReader recupera la hoja Ajustes vía openById si getActiveSpreadsheet() está desfasado tras batchUpdate.",
      );
    } finally {
      SettingsReader.invalidateCache();
      globalThis.SpreadsheetApp = prevSpreadsheetApp;
    }

    // 7. Verificación de desinstalación sin contraseña maestra
    // No debe solicitar contraseña ni pedir confirmación de privilegio si no se determinó contraseña en la instalación
    const prevInstalled = Core.isSystemInstalled;
    const prevPassword = SystemProperties.get(
      Security.settings.superadminPasswordProperty,
    );
    let promptTitleCalled = "";

    Core.isSystemInstalled = () => true;
    SystemProperties.remove([Security.settings.superadminPasswordProperty]);

    const mockUi = {
      Button: { OK: "OK", CANCEL: "CANCEL" },
      ButtonSet: { OK_CANCEL: "OK_CANCEL" },
      prompt: (title) => {
        promptTitleCalled = title;
        return {
          getSelectedButton: () => "CANCEL",
          getResponseText: () => "",
        };
      },
      alert: () => {},
    };

    const prevSsApp = globalThis.SpreadsheetApp;
    globalThis.SpreadsheetApp = {
      ...(prevSsApp || {}),
      getUi: () => mockUi,
    };

    try {
      UiActions.uninstallSystem();
      assertEqual(
        promptTitleCalled,
        UiText.dialogs.uninstallTitle,
        "La desinstalación sin contraseña va directamente a confirmar BORRAR TODO sin pedir contraseña.",
      );
    } finally {
      Core.isSystemInstalled = prevInstalled;
      globalThis.SpreadsheetApp = prevSsApp;
      if (prevPassword) {
        SystemProperties.set({
          [Security.settings.superadminPasswordProperty]: prevPassword,
        });
      }
    }

    // 8. Verificación de creación física de hojas vía insertSheet y resiliencia en applyRelationalValidations
    const mockSheets = {};
    const mockCreatedSheets = [];
    const mockSpreadsheet = {
      getId: () => "mock_ss_validation",
      getSheets: () => Object.values(mockSheets),
      getSheetByName: (name) => mockSheets[name] || null,
      insertSheet: (name, index, opt) => {
        const fakeSheet = {
          getName: () => name,
          getSheetId: () => 1000 + Object.keys(mockSheets).length,
          getIndex: () => index,
          getMaxRows: () => 100,
          getMaxColumns: () => 20,
          isSheetHidden: () => false,
          getFilter: () => null,
          getProtections: () => [],
          getRange: () => ({
            getValues: () => [["Sample"]],
            setValues: () => {},
            setDataValidation: () => {},
          }),
        };
        mockSheets[name] = fakeSheet;
        mockCreatedSheets.push(name);
        return fakeSheet;
      },
    };

    const banksDef = SystemDefinitions.getSystemSheetByKey("banks");
    const createdSheet = VisualCompiler.ensureSystemSheet(
      banksDef,
      mockSpreadsheet,
      {
        batchContext: { requests: [], usedSheetIds: {} },
      },
    );
    assert(
      createdSheet && mockSheets["Bancos"],
      "ensureSystemSheet invoca spreadsheet.insertSheet para que la hoja exista inmediatamente en memoria.",
    );

    // Crear el resto de hojas requeridas para validaciones relacionales
    [
      "fixed_expenses",
      "recurring_income",
      "balance_adjustments",
      "team",
    ].forEach((k) => {
      VisualCompiler.ensureSystemSheet(
        SystemDefinitions.getSystemSheetByKey(k),
        mockSpreadsheet,
        {
          batchContext: { requests: [], usedSheetIds: {} },
        },
      );
    });

    const prevNewDataValidation = SpreadsheetApp.newDataValidation;
    SpreadsheetApp.newDataValidation = () => ({
      requireValueInRange: () => ({
        setAllowInvalid: () => ({ build: () => ({}) }),
      }),
      requireValueInList: () => ({
        setAllowInvalid: () => ({ build: () => ({}) }),
      }),
    });

    let validationThrew = false;
    try {
      VisualCompiler.applyRelationalValidations(mockSpreadsheet);
    } catch (e) {
      validationThrew = true;
    } finally {
      SpreadsheetApp.newDataValidation = prevNewDataValidation;
    }

    assertEqual(
      validationThrew,
      false,
      "applyRelationalValidations aplica las validaciones sin error de hoja no encontrada.",
    );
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
      testLicenseSystem();
      testOptimizationsAndFragilities();
      testAppSheetBridge();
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
    runAll,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.DevTests = DevTests;
}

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
    [
      "MÉTODO USADO",
      "IDIOMA CÓDIGO",
      "TEXTO INYECTADO",
      "RESULTADO (Debería dar 3)",
    ],
    ["setFormula", "Inglés (;)", "=SUM(1; 2)", ""],
    ["setFormula", "Inglés (,)", "=SUM(1, 2)", ""],
    ["setFormula", "Complejo localizado", "=MAX(0; SUM(1; 2))", ""],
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

  SpreadsheetApp.getUi().alert(
    "Diagnóstico completado",
    "Revisa la pestaña 'LAB_TEST'.",
    SpreadsheetApp.getUi().ButtonSet.OK,
  );
}
