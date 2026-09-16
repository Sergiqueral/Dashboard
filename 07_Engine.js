/**
 * 07_Engine.js
 * Nivel: Capa de Dominio (Configuración y Modelos)
 * Responsabilidad: Catálogo declarativo del Motor de Cálculo (Fórmulas Nativas US English).
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const Engine = (function () {
  // --------------------------------------------------------------------------
  // RESOLUCIÓN DINÁMICA DE HOJAS
  // --------------------------------------------------------------------------

  /**
   * Resuelve el nombre visual de una hoja consultando el catálogo central (SystemCatalog)
   * o utilizando el fallback especificado si se ejecuta en aislamiento.
   * @param {string} key - Clave canónica de la hoja (ej. "banks", "sales").
   * @param {string} fallbackName - Nombre por defecto.
   * @returns {string} Nombre visual de la hoja.
   */
  function resolveSheetName_(key, fallbackName) {
    if (
      typeof SystemCatalog !== "undefined" &&
      typeof SystemCatalog.getSheetName === "function"
    ) {
      return SystemCatalog.getSheetName(key, fallbackName);
    }
    if (
      typeof SystemCatalog !== "undefined" &&
      typeof SystemCatalog.getNamesMap === "function"
    ) {
      const map = SystemCatalog.getNamesMap();
      if (map && map[key]) return map[key];
    }
    return fallbackName;
  }

  /**
   * Sanitiza y entrecomilla un nombre de hoja para fórmulas de Google Sheets
   * si contiene espacios o caracteres especiales no alfanuméricos.
   * @param {string} name - Nombre de la hoja a entrecomillar.
   * @returns {string} Referencia segura para fórmulas (ej. 'Gastos Fijos' o Bancos).
   */
  function quoteSheet_(name) {
    if (!name) return "''";
    const cleaned = String(name).replace(/^'+|'+$/g, "");
    return /^[a-zA-Z0-9_]+$/.test(cleaned)
      ? cleaned
      : `'${cleaned.replace(/'/g, "''")}'`;
  }

  // Referencias canónicas resueltas a nivel de catálogo
  const S_BANKS = quoteSheet_(resolveSheetName_("banks", "Bancos"));
  const S_SALES = quoteSheet_(resolveSheetName_("sales", "Ventas"));
  const S_PURCHASES = quoteSheet_(resolveSheetName_("purchases", "Compras"));
  const S_REFUNDS = quoteSheet_(resolveSheetName_("refunds", "Abonos"));
  const S_EXPENSES = quoteSheet_(resolveSheetName_("expenses", "Gastos"));
  const S_FIXED_EXPENSES = quoteSheet_(
    resolveSheetName_("fixed_expenses", "Gastos Fijos"),
  );
  const S_RECURRING_INCOME = quoteSheet_(
    resolveSheetName_("recurring_income", "Ingresos Recurrentes"),
  );
  const S_TEAM = quoteSheet_(resolveSheetName_("team", "Equipo"));
  const S_ADJUSTMENTS = quoteSheet_(
    resolveSheetName_("balance_adjustments", "Ajustes de Saldo"),
  );
  const S_INVENTORY = quoteSheet_(resolveSheetName_("inventory", "Inventario"));
  const S_LOGS = quoteSheet_(resolveSheetName_("log", "Logs"));

  // --------------------------------------------------------------------------
  // CONSTANTES Y FUNCIONES AUXILIARES (Helpers)
  // --------------------------------------------------------------------------

  // Construye dinámicamente la fecha de inicio del año fiscal basándose en la configuración del usuario
  const fiscalMonthNumber =
    'SWITCH(CFG_FISCAL_MONTH_START,"Enero",1,"Febrero",2,"Marzo",3,"Abril",4,"Mayo",5,"Junio",6,"Julio",7,"Agosto",8,"Septiembre",9,"Octubre",10,"Noviembre",11,"Diciembre",12,1)';
  const fiscalYearStartFormula = `=DATE(YEAR(TODAY())-(MONTH(TODAY())<${fiscalMonthNumber}),${fiscalMonthNumber},1)`;

  /**
   * Helper: Calcula el coste/ingreso mensual equivalente de partidas con distintas periodicidades.
   * Divide el importe anualizado entre 12 para extraer la prorrata mensual exacta.
   */
  function monthlyEquivalentFormula_(
    sheetRefOrName,
    flowType,
    valueExpression,
  ) {
    const sheetRef = quoteSheet_(sheetRefOrName);
    const active = `${sheetRef}!$A$2:$A="SÍ"`;
    const periodicity = `${sheetRef}!$F$2:$F`;
    const value = valueExpression || `${sheetRef}!$L$2:$L`;
    const flowFilter = flowType ? `*(${sheetRef}!$D$2:$D="${flowType}")` : "";
    return `=SUMPRODUCT((${active})${flowFilter}*(${value})*((${periodicity}="Mensual")+(${periodicity}="Bimestral")/2+(${periodicity}="Trimestral")/3+(${periodicity}="Anual")/12+(${periodicity}="Bienal")/24))`;
  }

  /**
   * Helper: Suma los ajustes manuales de tesorería del mes en curso, filtrando por Tipo de Flujo.
   */
  function balanceAdjustmentFormula_(flowType) {
    const sheet = S_ADJUSTMENTS;
    const monthStart = "EOMONTH(TODAY(),-1)+1";
    const monthEnd = "EOMONTH(TODAY(),0)";
    return `=SUMIFS(${sheet}!$G$2:$G,${sheet}!$D$2:$D,"${flowType}",${sheet}!$A$2:$A,">="&(${monthStart}),${sheet}!$A$2:$A,"<="&${monthEnd})-SUMIFS(${sheet}!$G$2:$G,${sheet}!$D$2:$D,"${flowType}",${sheet}!$A$2:$A,">="&(${monthStart}),${sheet}!$A$2:$A,"<="&${monthEnd},${sheet}!$E$2:$E,"<>",${sheet}!$F$2:$F,"<>")`;
  }

  /**
   * Helper: Previene fórmulas "espagueti". Genera dinámicamente un SUMIFS filtrado por el mes actual.
   * @param {string} sheetRefOrName - Hoja destino (ej. S_SALES o "Ventas").
   * @param {string} sumCol - Columna de valores a sumar (ej. "G" Total, "E" Base).
   * @param {string} dateCol - Columna de fecha a filtrar (ej. "H" Pago, "C" Documento).
   * @param {boolean} requirePaid - Si es true, exige que la columna J (Pagado) sea "SÍ".
   */
  function currentMonthSumFormula_(
    sheetRefOrName,
    sumCol,
    dateCol,
    requirePaid,
  ) {
    const sheetRef = quoteSheet_(sheetRefOrName);
    const monthStart = '">="&(EOMONTH(TODAY(),-1)+1)';
    const monthEnd = '"<="&EOMONTH(TODAY(),0)';

    if (requirePaid) {
      return `=SUMIFS(${sheetRef}!${sumCol}2:${sumCol}, ${sheetRef}!J2:J, "SÍ", ${sheetRef}!${dateCol}2:${dateCol}, ${monthStart}, ${sheetRef}!${dateCol}2:${dateCol}, ${monthEnd})`;
    } else {
      return `=SUMIFS(${sheetRef}!${sumCol}2:${sumCol}, ${sheetRef}!${dateCol}2:${dateCol}, ${monthStart}, ${sheetRef}!${dateCol}2:${dateCol}, ${monthEnd})`;
    }
  }

  // --------------------------------------------------------------------------
  // CATÁLOGO CENTRAL DE MÉTRICAS (Diccionario Inmutable)
  // --------------------------------------------------------------------------

  const METRICS = Object.freeze([
    // ==========================================================================
    // BLOQUE 1: SALDOS Y LIQUIDEZ (Tesorería y Supervivencia)
    // ==========================================================================

    Object.freeze({
      id: "SALDO_BANCARIO",
      label: "Saldo total de tesorería",
      formula: `=SUMIFS(${S_BANKS}!F2:F, ${S_BANKS}!A2:A, "SÍ")`,
      format: "currency",
      notas:
        "Suma de los saldos actuales de las cuentas activas en la hoja Bancos. Constituye la base bruta para calcular la CAJA_DISPONIBLE.",
    }),

    Object.freeze({
      id: "DESCUADRE_TESORERIA",
      label: "Descuadre de tesorería (Bancos vs Calculado)",
      formula: "=SALDO_BANCARIO - FLUJO_CAJA",
      format: "currency",
      notas:
        "Diferencia entre el saldo real en bancos (SALDO_BANCARIO) y el saldo teórico acumulado (FLUJO_CAJA: cobros totales menos compras, gastos y abonos pagados).",
    }),

    Object.freeze({
      id: "CAJA_DISPONIBLE",
      label: "Caja libre tras impuestos",
      formula: "=SALDO_BANCARIO - IMPUESTOS_PENDIENTES",
      format: "currency",
      notas:
        "Liquidez real de libre disposición. Deduce del SALDO_BANCARIO bruto la métrica IMPUESTOS_PENDIENTES (Bloque 4) para blindar el pasivo fiscal.",
    }),

    Object.freeze({
      id: "LIQUIDEZ_TOTAL",
      label: "Liquidez total con crédito (Actual)",
      formula: "=CAJA_DISPONIBLE + CFG_AVAILABLE_CREDIT",
      format: "currency",
      notas:
        "Capacidad financiera máxima. Consolida la CAJA_DISPONIBLE con el límite de pólizas de crédito no dispuestas (configurado en Ajustes).",
    }),

    Object.freeze({
      id: "GASTO_MENSUAL_PROMEDIO",
      label: "Consumo medio mensual de caja / Burn Rate",
      formula: `=(SUMIFS(${S_PURCHASES}!G2:G,${S_PURCHASES}!J2:J,"SÍ",${S_PURCHASES}!H2:H,">="&(TODAY()-90),${S_PURCHASES}!H2:H,"<="&TODAY())+SUMIFS(${S_EXPENSES}!G2:G,${S_EXPENSES}!J2:J,"SÍ",${S_EXPENSES}!H2:H,">="&(TODAY()-90),${S_EXPENSES}!H2:H,"<="&TODAY()))/3 + GASTOS_FIJOS_MES_OPERATIVO + NOMINAS_MES`,
      format: "currency",
      notas:
        "Ritmo de quema de caja (Burn Rate). Promedia los pagos reales a proveedores/gastos de los últimos 90 días, sumando GASTOS_FIJOS_MES_OPERATIVO y NOMINAS_MES (Bloque 6).",
    }),

    Object.freeze({
      id: "RUNWAY_MESES",
      label: "Autonomía de caja / Runway (Meses)",
      formula: "=IFERROR(CAJA_DISPONIBLE / GASTO_MENSUAL_PROMEDIO, 0)",
      format: "number",
      notas:
        "Ratio de supervivencia. Divide la CAJA_DISPONIBLE entre el GASTO_MENSUAL_PROMEDIO. Indica cuántos meses sobreviviría la empresa con ingresos nulos.",
    }),

    Object.freeze({
      id: "COBERTURA_DEUDAS",
      label: "Cobertura de obligaciones a corto plazo",
      formula:
        "=IF(PENDIENTE_PAGO=0, IF(SALDO_BANCARIO+PENDIENTE_COBRO>0, 1, 0), (SALDO_BANCARIO+PENDIENTE_COBRO)/PENDIENTE_PAGO)",
      format: "percentage",
      notas:
        "Prueba Ácida adaptada. Calcula si el SALDO_BANCARIO más el PENDIENTE_COBRO (Bloque 3) pueden liquidar todo el PENDIENTE_PAGO. ≥ 100% indica solvencia a corto plazo.",
    }),

    Object.freeze({
      id: "DISPONIBLE",
      label: "Disponible (Efectivo real en bancos)",
      formula: "=SALDO_BANCARIO",
      format: "currency",
      notas:
        "Dinero real en cuentas bancarias y caja (descontando descuadres). Base del Disponible contable.",
    }),

    Object.freeze({
      id: "REALIZABLE",
      label: "Realizable (Cobros a clientes < 12m)",
      formula: "=PENDIENTE_COBRO",
      format: "currency",
      notas:
        "Facturas emitidas pendientes de cobrar a clientes a menos de 12 meses.",
    }),

    Object.freeze({
      id: "EXISTENCIAS_STOCK",
      label: "Existencias (Stock de mercancía en almacén)",
      formula: "=CFG_STOCK_VALUATION",
      format: "currency",
      notas:
        "Valor contable de la mercancía en almacén. En empresas de servicios este valor es 0 €.",
    }),

    Object.freeze({
      id: "DEUDAS_CORTO_PLAZO",
      label: "Exigible a corto plazo (Pasivo corriente < 12m)",
      formula: "=PENDIENTE_PAGO + IMPUESTOS_PENDIENTES + CFG_SHORT_TERM_LOANS",
      format: "currency",
      notas:
        "Todo lo que debes pagar a menos de 12 meses: proveedores, impuestos devengados y amortización de préstamos a corto plazo.",
    }),

    Object.freeze({
      id: "DEUDAS_LARGO_PLAZO",
      label: "Exigible a largo plazo (Pasivo no corriente > 12m)",
      formula: "=CFG_LONG_TERM_DEBT",
      format: "currency",
      notas:
        "Deudas con vencimiento superior a 12 meses: préstamos bancarios a largo plazo, ICO e hipotecas.",
    }),

    Object.freeze({
      id: "ACTIVO_CORRIENTE",
      label: "Activo corriente (Circulante operativo)",
      formula: "=DISPONIBLE + REALIZABLE + EXISTENCIAS_STOCK",
      format: "currency",
      notas:
        "Suma de los activos operativos líquidos o convertibles en dinero en menos de 12 meses (Disponible + Realizable + Existencias).",
    }),

    Object.freeze({
      id: "ACTIVO_NO_CORRIENTE",
      label: "Activo no corriente (Inmovilizado y patrimonio)",
      formula: "=CFG_FIXED_ASSETS_VALUE",
      format: "currency",
      notas:
        "Valor de los bienes permanentes de la empresa: maquinaria, inmuebles, vehículos y equipos propios.",
    }),

    Object.freeze({
      id: "TOTAL_ACTIVOS",
      label: "Total Activos de la empresa",
      formula: "=ACTIVO_CORRIENTE + ACTIVO_NO_CORRIENTE",
      format: "currency",
      notas:
        "Valor global de todos los bienes y derechos de la empresa (circulante más inmovilizado).",
    }),

    Object.freeze({
      id: "TOTAL_DEUDAS",
      label: "Total Deudas de la empresa (Pasivo total)",
      formula: "=DEUDAS_CORTO_PLAZO + DEUDAS_LARGO_PLAZO",
      format: "currency",
      notas:
        "Suma de todas las obligaciones exigibles tanto a corto como a largo plazo.",
    }),

    Object.freeze({
      id: "PATRIMONIO_NETO",
      label: "Patrimonio neto (Valor contable de los socios)",
      formula: "=TOTAL_ACTIVOS - TOTAL_DEUDAS",
      format: "currency",
      notas:
        "Diferencia entre el valor total de los activos y las deudas totales. Representa el valor neto real de la empresa.",
    }),

    Object.freeze({
      id: "RATIO_LIQUIDEZ",
      label: "Ratio de Liquidez (Circulante / Deudas CP)",
      formula:
        "=IF(DEUDAS_CORTO_PLAZO=0, IF(ACTIVO_CORRIENTE>0, 2, 0), ACTIVO_CORRIENTE / DEUDAS_CORTO_PLAZO)",
      format: "number",
      notas:
        "Capacidad total para pagar deudas inminentes usando todo tu circulante. Ideal entre 1,5 y 2. Si es < 1, riesgo de suspensión de pagos inminente.",
    }),

    Object.freeze({
      id: "TEST_ACIDO",
      label: "Test Ácido (Liquidez real operativa)",
      formula:
        "=IF(DEUDAS_CORTO_PLAZO=0, IF((DISPONIBLE+REALIZABLE)>0, 1.5, 0), (DISPONIBLE + REALIZABLE) / DEUDAS_CORTO_PLAZO)",
      format: "number",
      notas:
        "Liquidez operativa real descontando el stock del almacén. Ideal cercano a 1 (por cada euro debido hay un euro rápido para pagar).",
    }),

    Object.freeze({
      id: "RATIO_TESORERIA",
      label: "Ratio de Tesorería (Disponibilidad inmediata)",
      formula:
        "=IF(DEUDAS_CORTO_PLAZO=0, IF(DISPONIBLE>0, 0.5, 0), DISPONIBLE / DEUDAS_CORTO_PLAZO)",
      format: "number",
      notas:
        "Capacidad de pago instantáneo con caja en banco. Ideal entre 0,2 y 0,3 (evita exceso de tesorería improductiva).",
    }),

    Object.freeze({
      id: "SOLVENCIA_GENERAL",
      label: "Ratio de Solvencia General (Garantía total)",
      formula:
        "=IF(TOTAL_DEUDAS=0, IF(TOTAL_ACTIVOS>0, 2.5, 0), TOTAL_ACTIVOS / TOTAL_DEUDAS)",
      format: "number",
      notas:
        "Garantía total de la empresa frente a todas sus deudas. Ideal > 1,5. Si es < 1, quiebra técnica.",
    }),

    Object.freeze({
      id: "RATIO_ENDEUDAMIENTO",
      label: "Ratio de Endeudamiento",
      formula: "=IF(TOTAL_ACTIVOS=0, 0, TOTAL_DEUDAS / TOTAL_ACTIVOS)",
      format: "percentage",
      notas:
        "Porcentaje de la empresa financiado por bancos y proveedores. Ideal < 50% (< 0,5). Mayor a 60% indica sobreendeudamiento.",
    }),

    Object.freeze({
      id: "DIAGNOSTICO_SUPERVIVENCIA",
      label: "Diagnóstico de Supervivencia (El Cuadrante)",
      formula:
        '=IF(AND(SOLVENCIA_GENERAL>=1.5, TEST_ACIDO>=1), "ESCENARIO IDEAL", IF(AND(SOLVENCIA_GENERAL<1.5, TEST_ACIDO>=1), "EL ILUSIONISTA", IF(AND(SOLVENCIA_GENERAL>=1.5, TEST_ACIDO<1), "GIGANTE ASFIXIADO", "ZONA DE QUIEBRA")))',
      format: "text",
      notas:
        "Ubicación en el cuadrante según cruce de solvencia y liquidez: Escenario Ideal, El Ilusionista, El Gigante Asfixiado o Zona de Quiebra.",
    }),

    Object.freeze({
      id: "ACCION_SUPERVIVENCIA",
      label: "Acción táctica recomendada",
      formula:
        '=IF(DIAGNOSTICO_SUPERVIVENCIA="ESCENARIO IDEAL", "Invertir y crecer", IF(DIAGNOSTICO_SUPERVIVENCIA="EL ILUSIONISTA", "Ese dinero no es tuyo: cancela deuda urgente", IF(DIAGNOSTICO_SUPERVIVENCIA="GIGANTE ASFIXIADO", "Oxígeno inmediato: factoring o renegociar plazos", "Concurso de acreedores o inyección urgente de capital")))',
      format: "text",
      notas:
        "Recomendación operativa según la posición en el cuadrante de liquidez y solvencia.",
    }),

    Object.freeze({
      id: "CUOTA_ANUAL_DEUDA",
      label: "Cuotas anuales de préstamos (Capital + Intereses)",
      formula:
        "=IF(CFG_ANNUAL_DEBT_SERVICE>0, CFG_ANNUAL_DEBT_SERVICE, CFG_SHORT_TERM_LOANS + (GASTOS_FIJOS_MES_FINANCIACION * 12))",
      format: "currency",
      notas:
        "Suma de las cuotas anuales exigibles de deuda bancaria (amortización a corto plazo más intereses anualizados de Gastos Fijos). Base para el DSCR.",
    }),

    Object.freeze({
      id: "EBITDA_ANUAL",
      label: "EBITDA anualizado (Capacidad de generación)",
      formula: "=RESULTADO_OPERATIVO_MES * 12",
      format: "currency",
      notas:
        "Proyección anualizada a ritmo actual (run-rate) del beneficio operativo de la empresa. Alimenta la cobertura bancaria.",
    }),

    Object.freeze({
      id: "DSCR",
      label: "Cobertura del Servicio de la Deuda (DSCR)",
      formula:
        "=IF(CUOTA_ANUAL_DEUDA<=0, IF(EBITDA_ANUAL>0, 3, 0), EBITDA_ANUAL / CUOTA_ANUAL_DEUDA)",
      format: "number",
      notas:
        "Debt Service Coverage Ratio. Ratio bancario que evalúa si el beneficio operativo cubre las letras del banco. Objetivo bancario: > 1,25.",
    }),

    Object.freeze({
      id: "DEUDAS_FINANCIERAS_TOTAL",
      label: "Deudas financieras totales (Bancos y préstamos)",
      formula: "=CFG_SHORT_TERM_LOANS + CFG_LONG_TERM_DEBT",
      format: "currency",
      notas:
        "Total de pasivo bancario y financiero consolidado tanto a corto como a largo plazo. Excluye deuda puramente comercial con proveedores.",
    }),

    Object.freeze({
      id: "RATIO_APALANCAMIENTO",
      label: "Ratio de Apalancamiento Financiero",
      formula:
        "=IF(PATRIMONIO_NETO<=0, IF(DEUDAS_FINANCIERAS_TOTAL>0, 5, 0), DEUDAS_FINANCIERAS_TOTAL / PATRIMONIO_NETO)",
      format: "number",
      notas:
        "Deudas Financieras / Fondos Propios. Mide la proporción de riesgo financiero asumido por entidades externas frente a los socios. Ideal <= 1.",
    }),

    Object.freeze({
      id: "BENEFICIO_NETO_ANUAL",
      label: "Beneficio Neto anualizado",
      formula: "=BENEFICIO_NETO_MES * 12",
      format: "currency",
      notas:
        "Proyección anualizada del resultado neto tras intereses e impuestos estimados. Base para el cálculo de la rentabilidad del socio (ROE).",
    }),

    Object.freeze({
      id: "ROE",
      label: "Rentabilidad Financiera / ROE",
      formula:
        "=IF(PATRIMONIO_NETO<=0, 0, BENEFICIO_NETO_ANUAL / PATRIMONIO_NETO)",
      format: "percentage",
      notas:
        "Return on Equity: Beneficio Neto Anual / Fondos Propios. Rentabilidad obtenida por el socio por cada euro de patrimonio neto invertido en la empresa.",
    }),

    Object.freeze({
      id: "SEPARADOR_1",
      label: "",
      formula: '=""',
      format: "number",
      notas: "",
    }),

    // ==========================================================================
    // BLOQUE 2: RENTABILIDAD Y SALUD DEL NEGOCIO (Acumulado del Ejercicio / YTD)
    // ==========================================================================

    Object.freeze({
      id: "INICIO_EJERCICIO",
      label: "Inicio del ejercicio fiscal",
      formula: fiscalYearStartFormula,
      format: "date",
      notas:
        "Punto de partida temporal dinámico (basado en Ajustes). Alimenta todos los filtros YTD (Year-To-Date) de este bloque.",
    }),

    Object.freeze({
      id: "VENTAS_NETAS",
      label: "Importe neto de cifra de negocios (YTD)",
      formula: `=SUMIFS(${S_SALES}!E2:E, ${S_SALES}!C2:C, ">="&INICIO_EJERCICIO, ${S_SALES}!C2:C, "<="&TODAY()) + SUMIFS(${S_REFUNDS}!E2:E, ${S_REFUNDS}!C2:C, ">="&INICIO_EJERCICIO, ${S_REFUNDS}!C2:C, "<="&TODAY())`,
      format: "currency",
      notas:
        "Facturación acumulada del año (Devengo, base imponible). Resta los abonos a las ventas desde el INICIO_EJERCICIO hasta hoy.",
    }),

    Object.freeze({
      id: "AJUSTE_EXISTENCIAS_EJERCICIO",
      label: "Variación de existencias (YTD)",
      formula: `=SUMIFS(${S_INVENTORY}!C2:C, ${S_INVENTORY}!A2:A, ">="&INICIO_EJERCICIO, ${S_INVENTORY}!A2:A, "<="&TODAY())`,
      format: "currency",
      notas:
        "Variación contable del inventario acumulada en el año. Cruza con la hoja Inventario para corregir el coste en el RESULTADO_OPERATIVO.",
    }),

    Object.freeze({
      id: "RESULTADO_OPERATIVO",
      label: "Resultado operativo / EBITDA (YTD)",
      formula: `=VENTAS_NETAS - SUMIFS(${S_PURCHASES}!E2:E, ${S_PURCHASES}!C2:C, ">="&INICIO_EJERCICIO, ${S_PURCHASES}!C2:C, "<="&TODAY()) - SUMIFS(${S_EXPENSES}!E2:E, ${S_EXPENSES}!C2:C, ">="&INICIO_EJERCICIO, ${S_EXPENSES}!C2:C, "<="&TODAY()) + AJUSTE_EXISTENCIAS_EJERCICIO`,
      format: "currency",
      notas:
        "EBITDA del ejercicio (Devengo). Resta compras y gastos (base imponible) a las VENTAS_NETAS, sumando el AJUSTE_EXISTENCIAS_EJERCICIO.",
    }),

    Object.freeze({
      id: "MARGEN_OPERATIVO",
      label: "Margen operativo (YTD)",
      formula: "=IFERROR(RESULTADO_OPERATIVO / VENTAS_NETAS, 0)",
      format: "percentage",
      notas:
        "Eficiencia comercial anual. Divide el RESULTADO_OPERATIVO entre las VENTAS_NETAS para obtener el % de beneficio puro por euro facturado.",
    }),

    Object.freeze({
      id: "FLUJO_CAJA",
      label: "Flujo de caja histórico acumulado",
      formula:
        "=VENTAS_COBRADAS_TOTAL + ABONOS_PAGADOS_TOTAL + COMPRAS_PAGADAS_TOTAL + GASTOS_PAGADOS_TOTAL",
      format: "currency",
      notas:
        "Tesorería generada desde el inicio de los registros. Suma cobros de ventas y añade devoluciones, compras y gastos pagados (todos con signo negativo en el Bloque 5).",
    }),

    Object.freeze({
      id: "SEPARADOR_2",
      label: "",
      formula: '=""',
      format: "number",
      notas: "",
    }),

    // ==========================================================================
    // BLOQUE 3: CAPITAL CIRCULANTE (Cuentas por Cobrar y Pagar)
    // ==========================================================================

    Object.freeze({
      id: "PENDIENTE_COBRO",
      label: "Cuentas por cobrar (Total)",
      formula: `=SUMIFS(${S_SALES}!G2:G, ${S_SALES}!J2:J, "NO") + SUMIFS(${S_REFUNDS}!G2:G, ${S_REFUNDS}!J2:J, "NO")`,
      format: "currency",
      notas:
        "Derechos comerciales pendientes (incluye IVA). Cruza hojas Ventas y Abonos donde el estado sea 'NO' pagado.",
    }),

    Object.freeze({
      id: "PENDIENTE_PAGO",
      label: "Cuentas por pagar (Total)",
      formula: `=SUMIFS(${S_PURCHASES}!G2:G, ${S_PURCHASES}!J2:J, "NO") + SUMIFS(${S_EXPENSES}!G2:G, ${S_EXPENSES}!J2:J, "NO")`,
      format: "currency",
      notas:
        "Obligaciones comerciales pendientes (incluye IVA). Cruza hojas Compras y Gastos donde el estado sea 'NO' pagado. Alimenta la COBERTURA_DEUDAS (Bloque 1).",
    }),

    Object.freeze({
      id: "POSICION_NETA",
      label: "Posición comercial neta",
      formula: "=PENDIENTE_COBRO - PENDIENTE_PAGO",
      format: "currency",
      notas:
        "Balance de working capital: PENDIENTE_COBRO menos PENDIENTE_PAGO. Alimenta el SALDO_TRAS_PENDIENTES (Bloque 7).",
    }),

    Object.freeze({
      id: "POSICION_NETA2",
      label: "Posición comercial neta",
      formula: "=SALDO_BANCARIO + POSICION_NETA",
      format: "currency",
      notas:
        "Balance de working capital: SALDO_BANCARIO más POSICION_NETA. Alimenta el SALDO_TRAS_PENDIENTES (Bloque 7).",
    }),

    Object.freeze({
      id: "MOROSIDAD_CLIENTES",
      label: "Deuda de clientes vencida (Morosidad)",
      formula: `=SUMIFS(${S_SALES}!G2:G, ${S_SALES}!J2:J, "NO", ${S_SALES}!I2:I, "<"&TODAY())`,
      format: "currency",
      notas:
        "Riesgo de liquidez. Suma las facturas de la hoja Ventas pendientes de cobro cuyo vencimiento es anterior a hoy.",
    }),

    Object.freeze({
      id: "RATIO_MOROSIDAD",
      label: "Ratio de morosidad comercial",
      formula: "=IFERROR(MOROSIDAD_CLIENTES / PENDIENTE_COBRO, 0)",
      format: "percentage",
      notas:
        "Calidad de la cartera. Divide MOROSIDAD_CLIENTES entre PENDIENTE_COBRO. Refleja el porcentaje de la deuda que ya está fuera de plazo.",
    }),

    Object.freeze({
      id: "TOTAL_DISPONIBLE_COBROS",
      label: "Caja Teórica + Cobros (Clientes)",
      formula: "=SALDO_BANCARIO + PENDIENTE_COBRO",
      format: "currency",
      notas:
        "Suma del saldo disponible en banco y las facturas pendientes de cobrar a clientes.",
    }),

    Object.freeze({
      id: "TOTAL_PAGOS_IMPUESTOS",
      label: "Pagos (Proveedores) + Impuestos",
      formula: "=PENDIENTE_PAGO + IMPUESTOS_PENDIENTES",
      format: "currency",
      notas:
        "Suma de los pagos pendientes a proveedores/gastos y la provisión de impuestos.",
    }),

    Object.freeze({
      id: "POSICION_NETA_GLOBAL",
      label: "Posición líquida global",
      formula: "=TOTAL_DISPONIBLE_COBROS - TOTAL_PAGOS_IMPUESTOS",
      format: "currency",
      notas:
        "Capacidad de liquidación. Diferencia entre el capital total a favor (saldo bancario calculado más deudas de clientes) y la suma de todos los compromisos (pagos pendientes e impuestos). Indica el saldo neto definitivo con el que contaría la empresa tras saldar absolutamente todas sus operaciones a corto plazo.",
    }),

    Object.freeze({
      id: "SEPARADOR_3",
      label: "",
      formula: '=""',
      format: "number",
      notas: "",
    }),

    // ==========================================================================
    // BLOQUE 4: IMPUESTOS Y OBLIGACIONES
    // ==========================================================================

    Object.freeze({
      id: "IVA_NETO",
      label: "Saldo de IVA estimado (Trimestre en curso)",
      formula: `=IF(CFG_TAX_IVA_REGIME="Exento",0,SUMIFS(${S_SALES}!F2:F,${S_SALES}!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),${S_SALES}!C2:C,"<="&TODAY())+SUMIFS(${S_REFUNDS}!F2:F,${S_REFUNDS}!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),${S_REFUNDS}!C2:C,"<="&TODAY())-(SUMIFS(${S_PURCHASES}!F2:F,${S_PURCHASES}!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),${S_PURCHASES}!C2:C,"<="&TODAY())+SUMIFS(${S_EXPENSES}!F2:F,${S_EXPENSES}!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),${S_EXPENSES}!C2:C,"<="&TODAY()))*CFG_TAX_IVA_PRORATA)`,
      format: "currency",
      notas:
        "Estimación Modelo 303. Calcula el IVA repercutido menos el soportado del trimestre en curso aplicando la prorrata de Ajustes.",
    }),

    Object.freeze({
      id: "RETENCIONES_IRPF_MES",
      label: "Retenciones de IRPF estimadas (Media mensual)",
      formula: monthlyEquivalentFormula_(
        S_FIXED_EXPENSES,
        null,
        `${S_FIXED_EXPENSES}!$I$2:$I*${S_FIXED_EXPENSES}!$K$2:$K`,
      ),
      format: "currency",
      notas:
        "Extrae de la hoja Gastos Fijos la prorrata mensual de las retenciones configuradas (Base Imponible * % Retención).",
    }),

    Object.freeze({
      id: "RETENCIONES_IRPF_TRIMESTRE",
      label: "Retenciones de IRPF a ingresar (Trimestre en curso)",
      formula: "=RETENCIONES_IRPF_MES * 3",
      format: "currency",
      notas:
        "Proyección Modelo 111/115. Multiplica las RETENCIONES_IRPF_MES por 3 para blindar este pasivo en el cierre trimestral.",
    }),

    Object.freeze({
      id: "PROVISION_SOCIEDADES",
      label: "Provisión Impuesto de Sociedades (Ejercicio en curso)",
      formula:
        "=MAX(0,(RESULTADO_OPERATIVO-CFG_PENDING_CORPORATE_TAX_BASE)*CFG_TAX_CORPORATE-CFG_PENDING_TAX_DEDUCTIONS)",
      format: "currency",
      notas:
        "Toma el RESULTADO_OPERATIVO (Bloque 2), le resta las BINs (Ajustes) y le aplica el tipo impositivo para calcular la reserva.",
    }),

    Object.freeze({
      id: "IMPUESTOS_PENDIENTES",
      label: "Reserva total de impuestos (Pasivo estimado)",
      formula:
        "=MAX(0,IVA_NETO-CFG_PENDING_IVA)+RETENCIONES_IRPF_TRIMESTRE+PROVISION_SOCIEDADES",
      format: "currency",
      notas:
        "Pasivo fiscal total. Suma IVA_NETO (menos arrastres), retenciones y Sociedades. Deduce este importe directo para calcular CAJA_DISPONIBLE (Bloque 1).",
    }),

    Object.freeze({
      id: "DIAS_HASTA_CIERRE_TRIMESTRE",
      label: "Días hasta liquidación trimestral AEAT",
      formula:
        "=MIN(IF(DATE(YEAR(TODAY()),4,20)>=TODAY(),DATE(YEAR(TODAY()),4,20),DATE(YEAR(TODAY())+1,4,20)),IF(DATE(YEAR(TODAY()),7,20)>=TODAY(),DATE(YEAR(TODAY()),7,20),DATE(YEAR(TODAY())+1,7,20)),IF(DATE(YEAR(TODAY()),10,20)>=TODAY(),DATE(YEAR(TODAY()),10,20),DATE(YEAR(TODAY())+1,10,20)),IF(DATE(YEAR(TODAY()),1,30)>=TODAY(),DATE(YEAR(TODAY()),1,30),DATE(YEAR(TODAY())+1,1,30)))-TODAY()",
      format: "number",
      notas:
        "Días restantes para el próximo cierre y presentación de modelos ante la AEAT (20 abr, 20 jul, 20 oct, 30 ene).",
    }),

    Object.freeze({
      id: "FONDO_IMPUESTOS_APARTADO",
      label: "Fondos fiscales en reserva (Cuentas protegidas)",
      formula: `=SUMIFS(${S_BANKS}!F2:F, ${S_BANKS}!A2:A, "SÍ", ${S_BANKS}!G2:G, "*Impuestos*") + SUMIFS(${S_BANKS}!F2:F, ${S_BANKS}!A2:A, "SÍ", ${S_BANKS}!G2:G, "*Reserva*")`,
      format: "currency",
      notas:
        "Saldo total disponible en cuentas bancarias clasificadas con uso 'Impuestos' o 'Reserva'. Evita mezclar el dinero de Hacienda con la tesorería de operaciones.",
    }),

    Object.freeze({
      id: "COBERTURA_RESERVA_FISCAL",
      label: "Cobertura de reserva fiscal protegida",
      formula:
        "=IF(IMPUESTOS_PENDIENTES<=0, 1, IFERROR(FONDO_IMPUESTOS_APARTADO / IMPUESTOS_PENDIENTES, 0))",
      format: "percentage",
      notas:
        "Porcentaje del pasivo fiscal (IVA + IRPF + IS) que ya está efectivamente reservado en cuentas protegidas. Objetivo: 100%.",
    }),

    Object.freeze({
      id: "IVA_REPERCUTIDO_MES",
      label: "IVA repercutido neto facturado (Mes actual)",
      formula: `=SUMIFS(${S_SALES}!F2:F, ${S_SALES}!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), ${S_SALES}!C2:C, "<="&EOMONTH(TODAY(),0)) + SUMIFS(${S_REFUNDS}!F2:F, ${S_REFUNDS}!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), ${S_REFUNDS}!C2:C, "<="&EOMONTH(TODAY(),0))`,
      format: "currency",
      notas:
        "Total de IVA facturado a clientes en el mes actual descontando abonos comerciales (criterio de devengo).",
    }),

    Object.freeze({
      id: "IVA_SOPORTADO_MES",
      label: "IVA soportado en compras y gastos (Mes actual)",
      formula: `=SUMIFS(${S_PURCHASES}!F2:F, ${S_PURCHASES}!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), ${S_PURCHASES}!C2:C, "<="&EOMONTH(TODAY(),0)) + SUMIFS(${S_EXPENSES}!F2:F, ${S_EXPENSES}!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), ${S_EXPENSES}!C2:C, "<="&EOMONTH(TODAY(),0))`,
      format: "currency",
      notas:
        "Total de cuotas de IVA devengadas en facturas de proveedores y acreedores recibidas durante el mes actual.",
    }),

    Object.freeze({
      id: "PROVISION_SOCIEDADES_MES",
      label: "Provisión mensual Impuesto de Sociedades",
      formula: "=MAX(0, RESULTADO_OPERATIVO_MES * CFG_TAX_CORPORATE)",
      format: "currency",
      notas:
        "Estimación mensual del impuesto sobre beneficios generada por la actividad económica del mes actual.",
    }),

    Object.freeze({
      id: "PROVISION_FISCAL_REAL_MES",
      label: "Provisión Fiscal Real / Hucha mensual",
      formula:
        "=MAX(0, IVA_REPERCUTIDO_MES) + RETENCIONES_IRPF_MES + PROVISION_SOCIEDADES_MES",
      format: "currency",
      notas:
        "Hucha fiscal mensual. Suma del IVA repercutido mensual + IRPF retenido mensual + Provisión de Impuesto de Sociedades. Indica la reserva real de caja a apartar.",
    }),

    Object.freeze({
      id: "TASA_IMPOSITIVA_EFECTIVA",
      label: "Tasa Impositiva Efectiva",
      formula:
        "=IF(RESULTADO_OPERATIVO<=0, 0, PROVISION_SOCIEDADES / RESULTADO_OPERATIVO)",
      format: "percentage",
      notas:
        "Impuestos sobre Sociedades / Beneficio Bruto. Refleja el porcentaje real de carga fiscal tras aplicar bases negativas, deducciones y bonificaciones fiscales.",
    }),

    Object.freeze({
      id: "RATIO_IVA_SOPORTADO_REPERCUTIDO",
      label: "Ratio de IVA (Soportado / Repercutido)",
      formula:
        "=IF(IVA_REPERCUTIDO_MES<=0, IF(IVA_SOPORTADO_MES>0, 2, 0), IVA_SOPORTADO_MES / IVA_REPERCUTIDO_MES)",
      format: "percentage",
      notas:
        "IVA de compras dividido entre IVA de ventas. Si supera el 100%, la empresa soporta más IVA del que repercute y está financiando a Hacienda.",
    }),

    Object.freeze({
      id: "SEPARADOR_4",
      label: "",
      formula: '=""',
      format: "number",
      notas: "",
    }),

    // ==========================================================================
    // BLOQUE 5: MÉTRICAS BASE INTERNAS (Acumulados históricos)
    // ==========================================================================

    Object.freeze({
      id: "VENTAS_COBRADAS_BASE",
      label: "Ventas históricas cobradas (Base Imponible)",
      formula: `=SUMIFS(${S_SALES}!E2:E, ${S_SALES}!J2:J, "SÍ")`,
      format: "currency",
      notas: "Acumulador bruto sin filtros de fecha. Uso interno.",
    }),

    Object.freeze({
      id: "COMPRAS_PAGADAS_BASE",
      label: "Compras históricas pagadas (Base Imponible)",
      formula: `=-SUMIFS(${S_PURCHASES}!E2:E, ${S_PURCHASES}!J2:J, "SÍ")`,
      format: "currency",
      notas:
        "Acumulador bruto sin filtros de fecha (signo negativo). Uso interno.",
    }),

    Object.freeze({
      id: "ABONOS_PAGADOS_BASE",
      label: "Devoluciones históricas pagadas (Base Imponible)",
      formula: `=SUMIFS(${S_REFUNDS}!E2:E, ${S_REFUNDS}!J2:J, "SÍ")`,
      format: "currency",
      notas: "Acumulador bruto sin filtros de fecha. Uso interno.",
    }),

    Object.freeze({
      id: "GASTOS_PAGADOS_BASE",
      label: "Gastos operativos históricos pagados (Base Imponible)",
      formula: `=-SUMIFS(${S_EXPENSES}!E2:E, ${S_EXPENSES}!J2:J, "SÍ")`,
      format: "currency",
      notas:
        "Acumulador bruto sin filtros de fecha (signo negativo). Uso interno.",
    }),

    Object.freeze({
      id: "VENTAS_COBRADAS_TOTAL",
      label: "Cobros históricos por ventas (Total con IVA)",
      formula: `=SUMIFS(${S_SALES}!G2:G, ${S_SALES}!J2:J, "SÍ")`,
      format: "currency",
      notas:
        "Acumulador total de caja. Alimenta la fórmula de FLUJO_CAJA histórico (Bloque 2).",
    }),

    Object.freeze({
      id: "COMPRAS_PAGADAS_TOTAL",
      label: "Pagos históricos a proveedores (Total con IVA)",
      formula: `=-SUMIFS(${S_PURCHASES}!G2:G, ${S_PURCHASES}!J2:J, "SÍ")`,
      format: "currency",
      notas:
        "Acumulador total de salidas (signo negativo). Alimenta la fórmula de FLUJO_CAJA histórico (Bloque 2).",
    }),

    Object.freeze({
      id: "ABONOS_PAGADOS_TOTAL",
      label: "Pagos históricos por devoluciones (Total con IVA)",
      formula: `=SUMIFS(${S_REFUNDS}!G2:G, ${S_REFUNDS}!J2:J, "SÍ")`,
      format: "currency",
      notas:
        "Acumulador total de salidas negativas. Alimenta la fórmula de FLUJO_CAJA histórico (Bloque 2).",
    }),

    Object.freeze({
      id: "GASTOS_PAGADOS_TOTAL",
      label: "Pagos históricos por gastos operativos (Total con IVA)",
      formula: `=-SUMIFS(${S_EXPENSES}!G2:G, ${S_EXPENSES}!J2:J, "SÍ")`,
      format: "currency",
      notas:
        "Acumulador total de salidas de gasto (signo negativo). Alimenta la fórmula de FLUJO_CAJA histórico (Bloque 2).",
    }),

    Object.freeze({
      id: "PAGADO_TOTAL",
      label: "Total histórico de pagos operativos (Total con IVA)",
      formula: "=COMPRAS_PAGADAS_TOTAL + GASTOS_PAGADOS_TOTAL",
      format: "currency",
      notas: "Suma consolidada histórica de compras y gastos. Uso interno.",
    }),

    Object.freeze({
      id: "TOTAL_COMPRAS",
      label: "Volumen histórico de compras (Base Imponible)",
      formula: `=SUM(${S_PURCHASES}!E2:E)`,
      format: "currency",
      notas:
        "Total devengado en compras desde el origen de datos. Uso interno.",
    }),

    Object.freeze({
      id: "TOTAL_GASTOS",
      label: "Volumen histórico de gastos (Base Imponible)",
      formula: `=SUM(${S_EXPENSES}!E2:E)`,
      format: "currency",
      notas:
        "Total devengado en gastos operativos desde el origen de datos. Uso interno.",
    }),

    // ==========================================================================
    // BLOQUE 6: FLUJO DE CAJA POR ACTIVIDAD (FCO / FCI / FCF / FCL)
    // ==========================================================================

    Object.freeze({
      id: "NOMINAS_MES",
      label: "Coste de personal vigente (Media mensual)",
      formula: `=SUMIFS(${S_TEAM}!L2:L,${S_TEAM}!A2:A,"SÍ",${S_TEAM}!G2:G,"<="&TODAY(),${S_TEAM}!H2:H,"")+SUMIFS(${S_TEAM}!L2:L,${S_TEAM}!A2:A,"SÍ",${S_TEAM}!G2:G,"<="&TODAY(),${S_TEAM}!H2:H,">="&TODAY())`,
      format: "currency",
      notas:
        "Cruza la hoja Equipo. Suma coste empresa total de empleados activos. Base para el COSTE_ESTRUCTURA_MES.",
    }),

    Object.freeze({
      id: "GASTOS_FIJOS_MES_OPERATIVO",
      label: "Gastos fijos operativos (Media mensual)",
      formula: monthlyEquivalentFormula_(S_FIXED_EXPENSES, "Operativo"),
      format: "currency",
      notas:
        "Base recurrente de gastos operativos (hoja Gastos Fijos). Componente principal del COSTE_ESTRUCTURA_MES.",
    }),

    Object.freeze({
      id: "GASTOS_FIJOS_MES_INVERSION",
      label: "Gastos fijos de inversión (Media mensual)",
      formula: monthlyEquivalentFormula_(S_FIXED_EXPENSES, "Inversión"),
      format: "currency",
      notas:
        "Compromisos recurrentes clasificados como inversión. Se deducirán para hallar el FCI.",
    }),

    Object.freeze({
      id: "GASTOS_FIJOS_MES_FINANCIACION",
      label: "Gastos fijos de financiación (Media mensual)",
      formula: monthlyEquivalentFormula_(S_FIXED_EXPENSES, "Financiación"),
      format: "currency",
      notas:
        "Compromisos recurrentes de deudas/préstamos. Se deducirán para hallar el FCF.",
    }),

    Object.freeze({
      id: "INGRESOS_FIJOS_MES_OPERATIVO",
      label: "Ingresos recurrentes operativos (Media mensual)",
      formula: monthlyEquivalentFormula_(S_RECURRING_INCOME, "Operativo"),
      format: "currency",
      notas:
        "Base de ingresos seguros. Sirve para calcular el RESULTADO_RECURRENTE_MES y la COBERTURA_ESTRUCTURA.",
    }),

    Object.freeze({
      id: "INGRESOS_FIJOS_MES_INVERSION",
      label: "Ingresos recurrentes de inversión (Media mensual)",
      formula: monthlyEquivalentFormula_(S_RECURRING_INCOME, "Inversión"),
      format: "currency",
      notas: "Ingresos pasivos/desinversiones. Componente sumatorio del FCI.",
    }),

    Object.freeze({
      id: "INGRESOS_FIJOS_MES_FINANCIACION",
      label: "Ingresos recurrentes de financiación (Media mensual)",
      formula: monthlyEquivalentFormula_(S_RECURRING_INCOME, "Financiación"),
      format: "currency",
      notas:
        "Inyecciones recurrentes de liquidez externa. Componente sumatorio del FCF.",
    }),

    Object.freeze({
      id: "COSTE_ESTRUCTURA_MES",
      label: "Coste fijo de estructura (Mes actual)",
      formula: "=GASTOS_FIJOS_MES_OPERATIVO+NOMINAS_MES",
      format: "currency",
      notas:
        "Carga fija mínima. Suma GASTOS_FIJOS_MES_OPERATIVO y NOMINAS_MES. Vital para determinar el PUNTO_MUERTO_VENTAS (Bloque 7).",
    }),

    Object.freeze({
      id: "RESULTADO_RECURRENTE_MES",
      label: "Resultado recurrente (Mes actual)",
      formula: "=INGRESOS_FIJOS_MES_OPERATIVO-COSTE_ESTRUCTURA_MES",
      format: "currency",
      notas:
        "Resta el COSTE_ESTRUCTURA_MES a los INGRESOS_FIJOS_MES_OPERATIVO. Mide si la estructura es sostenible de forma inherente.",
    }),

    Object.freeze({
      id: "COBERTURA_ESTRUCTURA",
      label: "Cobertura de costes fijos (Mes actual)",
      formula: "=IFERROR(INGRESOS_FIJOS_MES_OPERATIVO/COSTE_ESTRUCTURA_MES,0)",
      format: "percentage",
      notas:
        "Divide INGRESOS_FIJOS_MES_OPERATIVO entre COSTE_ESTRUCTURA_MES. Ratio > 1 indica autonomía operativa absoluta.",
    }),

    Object.freeze({
      id: "BALANCE_OPERATIVO_MES",
      label: "Ajustes externos operativos (Mes actual)",
      formula: balanceAdjustmentFormula_("Operativo"),
      format: "currency",
      notas:
        "Impacto de ajustes manuales de tesorería clasificados como Operativos. Alimenta el FCO.",
    }),

    Object.freeze({
      id: "BALANCE_INVERSION_ACUM",
      label: "Ajustes externos de inversión (Mes actual)",
      formula: balanceAdjustmentFormula_("Inversión"),
      format: "currency",
      notas:
        "Impacto de ajustes manuales de tesorería clasificados como Inversión. Alimenta el FCI.",
    }),

    Object.freeze({
      id: "BALANCE_FINANCIACION_ACUM",
      label: "Ajustes externos de financiación (Mes actual)",
      formula: balanceAdjustmentFormula_("Financiación"),
      format: "currency",
      notas:
        "Impacto de ajustes manuales de tesorería clasificados como Financiación. Alimenta el FCF.",
    }),

    Object.freeze({
      id: "FCO",
      label: "Flujo de Caja Operativo / FCO (Estimado mes)",
      formula:
        "=FLUJO_CAJA_MES+INGRESOS_FIJOS_MES_OPERATIVO-GASTOS_FIJOS_MES_OPERATIVO-NOMINAS_MES+BALANCE_OPERATIVO_MES",
      format: "currency",
      notas:
        "Motor operativo principal. Suma FLUJO_CAJA_MES (Bloque 7), la estructura recurrente y el BALANCE_OPERATIVO_MES.",
    }),

    Object.freeze({
      id: "FCI",
      label: "Flujo de Caja de Inversión / FCI (Estimado mes)",
      formula:
        "=INGRESOS_FIJOS_MES_INVERSION - GASTOS_FIJOS_MES_INVERSION + BALANCE_INVERSION_ACUM",
      format: "currency",
      notas:
        "Resta los gastos de inversión fijos a los ingresos fijos, añadiendo los ajustes manuales BALANCE_INVERSION_ACUM.",
    }),

    Object.freeze({
      id: "FCF",
      label: "Flujo de Caja de Financiación / FCF (Estimado mes)",
      formula:
        "=INGRESOS_FIJOS_MES_FINANCIACION - GASTOS_FIJOS_MES_FINANCIACION + BALANCE_FINANCIACION_ACUM",
      format: "currency",
      notas:
        "Resta cuotas/gastos fijos de financiación a los ingresos fijos, añadiendo los ajustes manuales BALANCE_FINANCIACION_ACUM.",
    }),

    Object.freeze({
      id: "FCL",
      label: "Flujo de Caja Libre / FCL (Estimado mes)",
      formula: "=FCO + FCI",
      format: "currency",
      notas:
        "Dinero final libre para repartir a socios o pagar deuda principal. Suma el FCO y el FCI.",
    }),

    // ==========================================================================
    // BLOQUE 7: PULSO DEL MES ACTUAL (Caja, Rentabilidad y Solvencia)
    // ==========================================================================

    Object.freeze({
      id: "MES_ACTUAL",
      label: "Mes actual",
      formula:
        '=CHOOSE(MONTH(TODAY()), "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre")',
      format: "number",
      notas:
        "Pivote de fechas para este bloque. Permite a los usuarios contextualizar la situación 'Month-To-Date'.",
    }),

    // --- Criterio de CAJA ---

    Object.freeze({
      id: "COBROS_VENTAS_MES",
      label: "Cobros por ventas (Mes actual)",
      formula: currentMonthSumFormula_(S_SALES, "G", "H", true),
      format: "currency",
      notas:
        "Dinero real ingresado este mes (columna H 'Fecha pago'). Componente positivo del COBROS_TOTALES_MES.",
    }),

    Object.freeze({
      id: "PAGOS_DEVOLUCIONES_MES",
      label: "Devoluciones a clientes (Mes actual)",
      formula: currentMonthSumFormula_(S_REFUNDS, "G", "H", true),
      format: "currency",
      notas:
        "Dinero real devuelto este mes (columna H 'Fecha pago'). Componente negativo del COBROS_TOTALES_MES.",
    }),

    Object.freeze({
      id: "COBROS_TOTALES_MES",
      label: "Cobros netos totales (Mes actual)",
      formula: "=COBROS_VENTAS_MES + PAGOS_DEVOLUCIONES_MES",
      format: "currency",
      notas:
        "Liquidez comercial bruta. Cruza COBROS_VENTAS_MES y PAGOS_DEVOLUCIONES_MES. Fundamental para hallar el FLUJO_CAJA_MES.",
    }),

    Object.freeze({
      id: "PAGOS_PROVEEDORES_MES",
      label: "Pagos a proveedores (Mes actual)",
      formula: currentMonthSumFormula_(S_PURCHASES, "G", "H", true),
      format: "currency",
      notas:
        "Salidas reales de tesorería por compras (columna H 'Fecha pago'). Componente de PAGOS_TOTALES_MES.",
    }),

    Object.freeze({
      id: "PAGOS_GASTOS_MES",
      label: "Pagos por gastos operativos (Mes actual)",
      formula: currentMonthSumFormula_(S_EXPENSES, "G", "H", true),
      format: "currency",
      notas:
        "Salidas reales de tesorería por gastos (columna H 'Fecha pago'). Componente de PAGOS_TOTALES_MES.",
    }),

    Object.freeze({
      id: "PAGOS_TOTALES_MES",
      label: "Pagos totales realizados (Mes actual)",
      formula: "=PAGOS_PROVEEDORES_MES + PAGOS_GASTOS_MES",
      format: "currency",
      notas:
        "Salida total de caja. Cruza PAGOS_PROVEEDORES_MES y PAGOS_GASTOS_MES para deducirlo del FLUJO_CAJA_MES.",
    }),

    Object.freeze({
      id: "FLUJO_CAJA_MES",
      label: "Flujo de caja real (Mes actual)",
      formula: "=COBROS_TOTALES_MES - PAGOS_TOTALES_MES",
      format: "currency",
      notas:
        "Generación de caja pura del mes en curso. Diferencia exacta entre entradas y salidas reales. Se usa para calcular la CONVERSION_CAJA_MES.",
    }),

    // --- Criterio de DEVENGO ---

    Object.freeze({
      id: "INGRESOS_VENTAS_MES",
      label: "Ingresos por ventas (Mes actual)",
      formula: currentMonthSumFormula_(S_SALES, "E", "C", false),
      format: "currency",
      notas:
        "Facturación comercial del mes (columna C 'Fecha documento'). Componente positivo del INCN_MES.",
    }),

    Object.freeze({
      id: "INGRESOS_ABONOS_MES",
      label: "Abonos emitidos (Mes actual)",
      formula: currentMonthSumFormula_(S_REFUNDS, "E", "C", false),
      format: "currency",
      notas:
        "Reducciones comerciales del mes (columna C 'Fecha documento'). Componente negativo del INCN_MES.",
    }),

    Object.freeze({
      id: "INCN_MES",
      label: "Importe neto de la cifra de negocios (Mes actual)",
      formula: "=INGRESOS_VENTAS_MES + INGRESOS_ABONOS_MES",
      format: "currency",
      notas:
        "Ventas netas del mes en curso. Base superior de la Cuenta de Pérdidas y Ganancias. Punto de partida del RESULTADO_OPERATIVO_MES.",
    }),

    Object.freeze({
      id: "APROVISIONAMIENTOS_MES",
      label: "Aprovisionamientos (Mes actual)",
      formula: currentMonthSumFormula_(S_PURCHASES, "E", "C", false),
      format: "currency",
      notas:
        "Coste devengado en compras de mercaderías (columna C 'Fecha documento'). Componente de TOTAL_GASTOS_DEVENGADOS_MES.",
    }),

    Object.freeze({
      id: "GASTOS_EXPLOTACION_MES",
      label: "Gastos de explotación (Mes actual)",
      formula: currentMonthSumFormula_(S_EXPENSES, "E", "C", false),
      format: "currency",
      notas:
        "Coste devengado en servicios exteriores (columna C 'Fecha documento'). Componente de TOTAL_GASTOS_DEVENGADOS_MES.",
    }),

    Object.freeze({
      id: "TOTAL_GASTOS_DEVENGADOS_MES",
      label: "Gastos devengados totales (Mes actual)",
      formula: "=APROVISIONAMIENTOS_MES + GASTOS_EXPLOTACION_MES",
      format: "currency",
      notas:
        "Coste operativo total facturado. Se deduce del INCN_MES en el cálculo del RESULTADO_OPERATIVO_MES.",
    }),

    Object.freeze({
      id: "AJUSTE_EXISTENCIAS_MES",
      label: "Variación de existencias (Mes actual)",
      formula: currentMonthSumFormula_(S_INVENTORY, "C", "A", false),
      format: "currency",
      notas:
        "Regula el margen bruto contabilizando los cierres de inventario (hoja Inventario). Corrige el RESULTADO_OPERATIVO_MES sumando stock acumulado.",
    }),

    Object.freeze({
      id: "RESULTADO_OPERATIVO_MES",
      label: "Resultado operativo / EBITDA (Mes actual)",
      formula:
        "=INCN_MES - TOTAL_GASTOS_DEVENGADOS_MES + AJUSTE_EXISTENCIAS_MES",
      format: "currency",
      notas:
        "Beneficio antes de intereses e impuestos (EBITDA) exclusivamente del mes en curso.",
    }),

    Object.freeze({
      id: "MARGEN_OPERATIVO_MES",
      label: "Margen operativo (Mes actual)",
      formula: "=IFERROR(RESULTADO_OPERATIVO_MES / INCN_MES, 0)",
      format: "percentage",
      notas:
        "Eficiencia del mes. Divide RESULTADO_OPERATIVO_MES entre INCN_MES. Clave para evaluar beneficio por euro facturado.",
    }),

    Object.freeze({
      id: "CONVERSION_CAJA_MES",
      label: "Conversión de beneficio a caja (Mes actual)",
      formula: "=IFERROR(FLUJO_CAJA_MES / RESULTADO_OPERATIVO_MES, 0)",
      format: "percentage",
      notas:
        "Calidad del beneficio. Divide el FLUJO_CAJA_MES (Criterio de caja) entre el RESULTADO_OPERATIVO_MES (Criterio de devengo). Evalúa las políticas de cobro.",
    }),

    // --- Contraste DEVENGO vs CAJA ---

    Object.freeze({
      id: "DIFERENCIA_FACTURACION_COBROS_MES",
      label: "Diferencia Facturación vs Cobros (Devengo vs Caja)",
      formula: "=INCN_MES - COBROS_TOTALES_MES",
      format: "currency",
      notas:
        "Descuadre entre ventas facturadas del mes y cobros reales recibidos en banco.",
    }),

    Object.freeze({
      id: "DIFERENCIA_GASTOS_PAGOS_MES",
      label: "Diferencia Gastos devengados vs Pagos realizados",
      formula: "=TOTAL_GASTOS_DEVENGADOS_MES - PAGOS_TOTALES_MES",
      format: "currency",
      notas:
        "Descuadre entre gastos operativos devengados del mes y pagos salidos de banco.",
    }),

    // --- KPIs de RENTABILIDAD PURA ---

    Object.freeze({
      id: "MARGEN_BRUTO_VALOR_MES",
      label: "Margen Bruto en valor (Mes actual)",
      formula: "=INCN_MES - APROVISIONAMIENTOS_MES",
      format: "currency",
      notas:
        "Ventas netas menos aprovisionamientos directos en euros. Rentabilidad directa del producto/servicio.",
    }),

    Object.freeze({
      id: "MARGEN_BRUTO_MES",
      label: "Margen Bruto porcentual (Mes actual)",
      formula: "=IFERROR((INCN_MES - APROVISIONAMIENTOS_MES) / INCN_MES, 0)",
      format: "percentage",
      notas:
        "Rentabilidad pura del producto o servicio antes de costes fijos (Ventas - Costes Directos) / Ventas.",
    }),

    Object.freeze({
      id: "BENEFICIO_NETO_MES",
      label: "Beneficio Neto estimado (Mes actual)",
      formula:
        "=RESULTADO_OPERATIVO_MES - GASTOS_FIJOS_MES_FINANCIACION - IFERROR(RESULTADO_OPERATIVO_MES * CFG_TAX_CORPORATE, 0)",
      format: "currency",
      notas:
        "Beneficio neto tras estructura, intereses de financiación e impuestos estimados.",
    }),

    Object.freeze({
      id: "MARGEN_NETO_MES",
      label: "Margen Neto porcentual (Mes actual)",
      formula: "=IFERROR(BENEFICIO_NETO_MES / INCN_MES, 0)",
      format: "percentage",
      notas:
        "Beneficio Neto dividido entre ventas netas del mes. Dinero final para socios o reinversión.",
    }),

    Object.freeze({
      id: "PUNTO_MUERTO_VENTAS",
      label: "Punto de Equilibrio / Break-even (Mes actual)",
      formula:
        "=IF(OR(MARGEN_BRUTO_MES<=0, COSTE_ESTRUCTURA_MES<=0), 0, COSTE_ESTRUCTURA_MES / MARGEN_BRUTO_MES)",
      format: "currency",
      notas:
        "Umbral de rentabilidad mensual. Gastos Fijos divididos entre Margen Bruto (%). Cifra necesaria para cubrir costes y empezar a ganar beneficio.",
    }),

    // --- KPIs de RENDIMIENTO Y EFICIENCIA ---

    Object.freeze({
      id: "DIAS_COBRO_DSO",
      label: "Días de Cobro / DSO (Mes actual)",
      formula: "=IF(INCN_MES<=0, 0, (PENDIENTE_COBRO / INCN_MES) * 30)",
      format: "number",
      notas:
        "Días promedio que tarda la empresa en cobrar sus facturas desde la emisión (DSO).",
    }),

    Object.freeze({
      id: "DIAS_PAGO_DPO",
      label: "Días de Pago / DPO (Mes actual)",
      formula:
        "=IF(APROVISIONAMIENTOS_MES<=0, 0, (PENDIENTE_PAGO / APROVISIONAMIENTOS_MES) * 30)",
      format: "number",
      notas:
        "Días promedio que tarda la empresa en pagar a proveedores (DPO). Idealmente superior a DSO.",
    }),

    Object.freeze({
      id: "DIAS_INVENTARIO_DIO",
      label: "Días de Inventario / DIO (Mes actual)",
      formula:
        "=IF(APROVISIONAMIENTOS_MES<=0, 0, (EXISTENCIAS_STOCK / APROVISIONAMIENTOS_MES) * 30)",
      format: "number",
      notas:
        "Days Inventory Outstanding (DIO). Días medios que las mercancías o productos permanecen en stock antes de ser vendidos. En empresas de servicios es 0.",
    }),

    Object.freeze({
      id: "CICLO_CONVERSION_EFECTIVO",
      label: "Ciclo de Conversión de Efectivo / CCE (Días)",
      formula: "=DIAS_COBRO_DSO + DIAS_INVENTARIO_DIO - DIAS_PAGO_DPO",
      format: "number",
      notas:
        "DSO (Cobro) + DIO (Stock) - DPO (Pago). Días que la tesorería de la empresa está inmovilizada en el ciclo de explotación. Cuanto menor o negativo, mayor eficiencia de circulante.",
    }),

    Object.freeze({
      id: "PLANTILLA_ACTIVA",
      label: "Plantilla activa de trabajadores",
      formula: `=MAX(1, COUNTIFS(${S_TEAM}!A2:A, "SÍ", ${S_TEAM}!G2:G, "<="&TODAY(), ${S_TEAM}!H2:H, "") + COUNTIFS(${S_TEAM}!A2:A, "SÍ", ${S_TEAM}!G2:G, "<="&TODAY(), ${S_TEAM}!H2:H, ">="&TODAY()))`,
      format: "number",
      notas:
        "Recuento total de empleados activos con fecha de alta válida y sin baja en la hoja Equipo.",
    }),

    Object.freeze({
      id: "RENTABILIDAD_POR_EMPLEADO",
      label: "Rentabilidad por Empleado (Mes actual)",
      formula: "=IFERROR(RESULTADO_OPERATIVO_MES / PLANTILLA_ACTIVA, 0)",
      format: "currency",
      notas:
        "EBITDA mensual dividido entre la plantilla activa. Mide la eficiencia y productividad del equipo.",
    }),

    // --- COMPARATIVAS TEMPORALES Y CONTEXTO ---

    Object.freeze({
      id: "PRESUPUESTO_VENTAS_MES",
      label: "Presupuesto de ventas (Mes actual)",
      formula: "=CFG_MONTHLY_SALES_TARGET",
      format: "currency",
      notas:
        "Facturación neta prevista o planificada en los ajustes del sistema.",
    }),

    Object.freeze({
      id: "DESVIACION_PRESUPUESTO_MES",
      label: "Desviación presupuestaria de ventas (Mes actual)",
      formula: "=INCN_MES - PRESUPUESTO_VENTAS_MES",
      format: "currency",
      notas:
        "Diferencia neta entre las ventas reales y el presupuesto planificado en Ajustes.",
    }),

    Object.freeze({
      id: "CUMPLIMIENTO_PRESUPUESTO_MES",
      label: "Cumplimiento del presupuesto de ventas (Mes actual)",
      formula: "=IFERROR(INCN_MES / PRESUPUESTO_VENTAS_MES, 0)",
      format: "percentage",
      notas:
        "Porcentaje de ejecución del presupuesto mensual de ventas planificado.",
    }),

    Object.freeze({
      id: "INCN_MES_ANTERIOR",
      label: "Ventas netas mes anterior (Devengo)",
      formula: `=SUMIFS(${S_SALES}!E2:E, ${S_SALES}!C2:C, ">="&(EOMONTH(TODAY(),-2)+1), ${S_SALES}!C2:C, "<="&EOMONTH(TODAY(),-1)) + SUMIFS(${S_REFUNDS}!E2:E, ${S_REFUNDS}!C2:C, ">="&(EOMONTH(TODAY(),-2)+1), ${S_REFUNDS}!C2:C, "<="&EOMONTH(TODAY(),-1))`,
      format: "currency",
      notas:
        "Facturación net devengada en el mes calendario anterior para cálculo MoM.",
    }),

    Object.freeze({
      id: "VARIACION_MOM_VENTAS",
      label: "Variación ventas MoM (Mes actual vs anterior)",
      formula:
        "=IFERROR((INCN_MES - INCN_MES_ANTERIOR) / INCN_MES_ANTERIOR, 0)",
      format: "percentage",
      notas:
        "Crecimiento o decrecimiento porcentual frente al mes inmediatamente anterior (Month over Month).",
    }),

    Object.freeze({
      id: "INCN_MES_ANO_ANTERIOR",
      label: "Ventas netas mismo mes año anterior (Devengo)",
      formula: `=SUMIFS(${S_SALES}!E2:E, ${S_SALES}!C2:C, ">="&EDATE(EOMONTH(TODAY(),-1)+1,-12), ${S_SALES}!C2:C, "<="&EDATE(EOMONTH(TODAY(),0),-12)) + SUMIFS(${S_REFUNDS}!E2:E, ${S_REFUNDS}!C2:C, ">="&EDATE(EOMONTH(TODAY(),-1)+1,-12), ${S_REFUNDS}!C2:C, "<="&EDATE(EOMONTH(TODAY(),0),-12))`,
      format: "currency",
      notas:
        "Facturación neta devengada en el mismo mes del año anterior para cálculo YoY sin estacionalidad.",
    }),

    Object.freeze({
      id: "VARIACION_YOY_VENTAS",
      label: "Variación ventas YoY (Mismo mes año anterior)",
      formula:
        "=IFERROR((INCN_MES - INCN_MES_ANO_ANTERIOR) / INCN_MES_ANO_ANTERIOR, 0)",
      format: "percentage",
      notas:
        "Crecimiento o decrecimiento porcentual interanual Year-over-Year frente al mismo mes del ejercicio anterior.",
    }),

    Object.freeze({
      id: "SALDO_TRAS_PENDIENTES",
      label: "Saldo bancario proyectado (Tras pendientes)",
      formula: "=FLUJO_CAJA + POSICION_NETA",
      format: "currency",
      notas:
        "Simulación de liquidez. Suma el SALDO_BANCARIO (Bloque 1) y la POSICION_NETA (Bloque 3, cobros pendientes menos pagos pendientes).",
    }),

    // ==========================================================================
    // BLOQUE 8: DESGLOSE DE SALIDAS DE CAJA POR NATURALEZA
    // ==========================================================================

    Object.freeze({
      id: "COSTE_DIRECTO_SALIDAS_MES",
      label: "Coste de Bienes y Servicios (COGS · Mes)",
      formula: "=PAGOS_PROVEEDORES_MES",
      format: "currency",
      notas:
        "Pagos reales por compras de mercancías, suministros directos y aprovisionamientos del mes (Coste de Ventas / COGS).",
    }),

    Object.freeze({
      id: "GASTOS_FUNCIONAMIENTO_SALIDAS_MES",
      label: "Gastos de Funcionamiento (OPEX · Mes)",
      formula: "=PAGOS_GASTOS_MES + GASTOS_FIJOS_MES_OPERATIVO",
      format: "currency",
      notas:
        "Pagos de gastos operativos del mes más la cuota mensual de gastos fijos operativos (Gastos de Explotación / OPEX).",
    }),

    Object.freeze({
      id: "GASTOS_ADICIONALES_SALIDAS_MES",
      label: "Gastos Adicionales (Financiación e Impuestos · Mes)",
      formula:
        "=GASTOS_FIJOS_MES_FINANCIACION + IFERROR(IMPUESTOS_PENDIENTES / 3, 0)",
      format: "currency",
      notas:
        "Cuota de préstamos/intereses más la prorrata mensual de la reserva fiscal (Financiación e Impuestos).",
    }),

    // ==========================================================================
    // BLOQUE 9: ESTADO Y TRAZABILIDAD DE SINCRONIZACIÓN (Auditoría en tiempo real)
    // ==========================================================================

    Object.freeze({
      id: "ULTIMA_SYNC_FECHA",
      label: "Fecha de última sincronización exitosa",
      formula: `=IFERROR(LOOKUP(2, 1/((${S_LOGS}!$B$2:$B="OK")*(${S_LOGS}!$A$2:$A<>"")), ${S_LOGS}!$A$2:$A), "")`,
      format: "date",
      notas:
        "Fecha y hora de la sincronización más reciente registrada en Logs con resultado OK.",
    }),

    Object.freeze({
      id: "ULTIMA_SYNC_USUARIO",
      label: "Usuario de última sincronización",
      formula: `=IFERROR(REGEXEXTRACT(LOOKUP(2, 1/((${S_LOGS}!$B$2:$B="OK")*(${S_LOGS}!$A$2:$A<>"")), ${S_LOGS}!$F$2:$F), "\\|\\s*Usuari[oa]:\\s*([^|\\]]+)"), "Sistema")`,
      format: "text",
      notas:
        "Identificador del usuario que ejecutó la última sincronización registrado en los detalles de Logs.",
    }),

    Object.freeze({
      id: "ULTIMA_SYNC_TEXTO",
      label: "Texto de última sincronización (Dashboard)",
      formula:
        '=IFERROR(IF(OR(ISBLANK(ULTIMA_SYNC_FECHA), ULTIMA_SYNC_FECHA=""), "Sin sincronizaciones registradas", "Última sincronización: "&TEXT(ULTIMA_SYNC_FECHA, "dd/MM/yyyy HH:mm")&" · "&ULTIMA_SYNC_USUARIO), "Sin sincronizaciones registradas")',
      format: "text",
      notas:
        "Etiqueta compuesta reactiva consumida por el widget de cabecera del Dashboard.",
    }),
  ]);

  // Exponemos la API protegida del motor
  return Object.freeze({
    metrics: METRICS,
    /**
     * Busca la definición de una métrica por su ID (ej. "SALDO_BANCARIO")
     * @param {string} id - El identificador de la métrica
     * @return {Object|undefined} La métrica encontrada o undefined
     */
    getById: (id) => METRICS.find((metric) => metric.id === id),
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.Engine = Engine;
}
