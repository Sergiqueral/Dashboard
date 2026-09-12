/**
 * 03_Engine.js
 * Nivel: Capa de Dominio (Configuración y Modelos)
 * Responsabilidad: Catálogo declarativo del Motor de Cálculo (Fórmulas Nativas US English).
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const Engine = (function () {
  const fiscalMonthNumber = 'SWITCH(CFG_FISCAL_MONTH_START,"Enero",1,"Febrero",2,"Marzo",3,"Abril",4,"Mayo",5,"Junio",6,"Julio",7,"Agosto",8,"Septiembre",9,"Octubre",10,"Noviembre",11,"Diciembre",12,1)';
  const fiscalYearStartFormula = `=DATE(YEAR(TODAY())-(MONTH(TODAY())<${fiscalMonthNumber}),${fiscalMonthNumber},1)`;

  function monthlyEquivalentFormula_(sheetName, flowType, valueExpression) {
    const active = `'${sheetName}'!$A$2:$A="SÍ"`;
    const periodicity = `'${sheetName}'!$F$2:$F`;
    const value = valueExpression || `'${sheetName}'!$L$2:$L`;
    const flowFilter = flowType ? `*('${sheetName}'!$D$2:$D="${flowType}")` : "";
    return `=SUMPRODUCT((${active})${flowFilter}*(${value})*((${periodicity}="Mensual")+(${periodicity}="Bimestral")/2+(${periodicity}="Trimestral")/3+(${periodicity}="Anual")/12+(${periodicity}="Bienal")/24))`;
  }

  function balanceAdjustmentFormula_(flowType) {
    const sheet = "'Ajustes de Saldo'";
    const monthStart = "EOMONTH(TODAY(),-1)+1";
    const monthEnd = "EOMONTH(TODAY(),0)";
    return `=SUMIFS(${sheet}!$G$2:$G,${sheet}!$D$2:$D,"${flowType}",${sheet}!$A$2:$A,">="&(${monthStart}),${sheet}!$A$2:$A,"<="&${monthEnd})-SUMIFS(${sheet}!$G$2:$G,${sheet}!$D$2:$D,"${flowType}",${sheet}!$A$2:$A,">="&(${monthStart}),${sheet}!$A$2:$A,"<="&${monthEnd},${sheet}!$E$2:$E,"<>",${sheet}!$F$2:$F,"<>")`;
  }
  /**
     * Helper para evitar "fórmulas espagueti". Genera dinámicamente un SUMIFS filtrado por el mes actual.
     * @param {string} sheetName - Nombre de la hoja (ej. "Ventas").
     * @param {string} sumCol - Columna a sumar (ej. "G" para Total, "E" para Base).
     * @param {string} dateCol - Columna de fecha a evaluar (ej. "H" para pago, "C" para devengo).
     * @param {boolean} requirePaid - Si es true, añade el filtro para exigir que la columna J sea "SÍ".
     */
  function currentMonthSumFormula_(sheetName, sumCol, dateCol, requirePaid) {
    const monthStart = '">="&(EOMONTH(TODAY(),-1)+1)';
    const monthEnd = '"<="&EOMONTH(TODAY(),0)';

    if (requirePaid) {
      return `=SUMIFS(${sheetName}!${sumCol}2:${sumCol}, ${sheetName}!J2:J, "SÍ", ${sheetName}!${dateCol}2:${dateCol}, ${monthStart}, ${sheetName}!${dateCol}2:${dateCol}, ${monthEnd})`;
    } else {
      return `=SUMIFS(${sheetName}!${sumCol}2:${sumCol}, ${sheetName}!${dateCol}2:${dateCol}, ${monthStart}, ${sheetName}!${dateCol}2:${dateCol}, ${monthEnd})`;
    }
  }

  const METRICS = Object.freeze([
    // ==========================================================================
    // BLOQUE 1: SALDOS Y LIQUIDEZ (Tesorería y Supervivencia)
    // ==========================================================================

    Object.freeze({
      id: "SALDO_BANCARIO",
      label: "Saldo total de tesorería (Actual)",
      formula: '=SUMIFS(Bancos!F2:F, Bancos!A2:A, "SÍ")',
      format: "currency",
      notas: "Suma consolidada de los saldos actuales declarados en todas las cuentas de tesorería activas (bancos, cajas físicas, pasarelas de pago y tarjetas de crédito)."
    }),

    Object.freeze({
      id: "CAJA_DISPONIBLE",
      label: "Caja libre tras impuestos (Actual)",
      formula: "=SALDO_BANCARIO - IMPUESTOS_PENDIENTES",
      format: "currency",
      notas: "Liquidez real y de libre disposición. Se obtiene restando al saldo bancario actual la reserva estimada para afrontar el próximo pago de pasivos por impuestos (IVA, IRPF y Sociedades)."
    }),

    Object.freeze({
      id: "LIQUIDEZ_TOTAL",
      label: "Liquidez total con crédito (Actual)",
      formula: "=CAJA_DISPONIBLE + CFG_AVAILABLE_CREDIT",
      format: "currency",
      notas: "Capacidad financiera máxima inmediata. Suma la caja libre tras impuestos y el crédito de financiación disponible no dispuesto (pólizas de crédito, líneas de descuento) configurado en Ajustes."
    }),

    Object.freeze({
      id: "GASTO_MENSUAL_PROMEDIO",
      label: "Consumo medio mensual de caja / Burn Rate",
      formula: '=(SUMIFS(Compras!G2:G,Compras!J2:J,"SÍ",Compras!H2:H,">="&(TODAY()-90),Compras!H2:H,"<="&TODAY())+SUMIFS(Gastos!G2:G,Gastos!J2:J,"SÍ",Gastos!H2:H,">="&(TODAY()-90),Gastos!H2:H,"<="&TODAY()))/3 + GASTOS_FIJOS_MES_OPERATIVO + NOMINAS_MES',
      format: "currency",
      notas: "Ritmo de salida de efectivo del negocio (Burn Rate). Calcula la media de los pagos reales operativos de los últimos 90 días, sumando el coste mensual de la estructura fija y las nóminas vigentes."
    }),

    Object.freeze({
      id: "RUNWAY_MESES",
      label: "Autonomía de caja / Runway (Meses)",
      formula: "=IFERROR(CAJA_DISPONIBLE / GASTO_MENSUAL_PROMEDIO, 0)",
      format: "number",
      notas: "Meses de supervivencia que la empresa puede soportar con la liquidez actual si sus ingresos cayeran a cero, manteniendo el consumo medio mensual de caja constante."
    }),

    Object.freeze({
      id: "COBERTURA_DEUDAS",
      label: "Cobertura de obligaciones a corto plazo",
      formula: "=IF(PENDIENTE_PAGO=0, IF(SALDO_BANCARIO+PENDIENTE_COBRO>0, 1, 0), (SALDO_BANCARIO+PENDIENTE_COBRO)/PENDIENTE_PAGO)",
      format: "percentage",
      notas: "Ratio de liquidez (Acid test adaptado). Indica en qué porcentaje se pueden cubrir las cuentas por pagar utilizando el saldo bancario actual más las cuentas por cobrar pendientes. Un valor igual o superior al 100% indica solvencia a corto plazo."
    }),

    Object.freeze({
      id: "SEPARADOR_1",
      label: "", // Déjalo en blanco
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 2: RENTABILIDAD Y SALUD DEL NEGOCIO (Acumulado del Ejercicio / YTD)
    // ==========================================================================

    Object.freeze({
      id: "INICIO_EJERCICIO",
      label: "Inicio del ejercicio fiscal",
      formula: fiscalYearStartFormula,
      format: "date",
      notas: "Fecha de inicio del ejercicio contable en curso. Se calcula automáticamente basándose en el mes de inicio configurado en la hoja de Ajustes."
    }),

    Object.freeze({
      id: "VENTAS_NETAS",
      label: "Importe neto de cifra de negocios (YTD)",
      formula: '=SUMIFS(Ventas!E2:E, Ventas!C2:C, ">="&INICIO_EJERCICIO, Ventas!C2:C, "<="&TODAY()) + SUMIFS(Abonos!E2:E, Abonos!C2:C, ">="&INICIO_EJERCICIO, Abonos!C2:C, "<="&TODAY())',
      format: "currency",
      notas: "Facturación real acumulada desde el inicio del ejercicio (Criterio de devengo). Consolida el volumen de ventas excluyendo impuestos y restando los abonos o rectificativas."
    }),

    Object.freeze({
      id: "AJUSTE_EXISTENCIAS_EJERCICIO",
      label: "Variación de existencias (YTD)",
      formula: '=SUMIFS(Inventario!C2:C, Inventario!A2:A, ">="&INICIO_EJERCICIO, Inventario!A2:A, "<="&TODAY())',
      format: "currency",
      notas: "Ajuste contable acumulado del valor del inventario en el ejercicio actual. Regulariza el coste de las compras en función del stock real disponible, afectando directamente al resultado."
    }),

    Object.freeze({
      id: "RESULTADO_OPERATIVO",
      label: "Resultado operativo / EBITDA (YTD)",
      formula: '=VENTAS_NETAS - SUMIFS(Compras!E2:E, Compras!C2:C, ">="&INICIO_EJERCICIO, Compras!C2:C, "<="&TODAY()) - SUMIFS(Gastos!E2:E, Gastos!C2:C, ">="&INICIO_EJERCICIO, Gastos!C2:C, "<="&TODAY()) + AJUSTE_EXISTENCIAS_EJERCICIO',
      format: "currency",
      notas: "Beneficio bruto de explotación acumulado en el año (Criterio de devengo). Refleja la rentabilidad de la actividad principal antes de aplicar impuestos, amortizaciones y gastos financieros."
    }),

    Object.freeze({
      id: "MARGEN_OPERATIVO",
      label: "Margen operativo (YTD)",
      formula: "=IFERROR(RESULTADO_OPERATIVO / VENTAS_NETAS, 0)",
      format: "percentage",
      notas: "Porcentaje de beneficio operativo obtenido por cada euro facturado en el año. Es el principal indicador de eficiencia del modelo de negocio."
    }),

    Object.freeze({
      id: "FLUJO_CAJA",
      label: "Flujo de caja histórico acumulado",
      // Corregida la dependencia: ABONOS_COBRADOS_TOTAL -> ABONOS_PAGADOS_TOTAL
      formula: "=VENTAS_COBRADAS_TOTAL + ABONOS_PAGADOS_TOTAL - COMPRAS_PAGADAS_TOTAL - GASTOS_PAGADOS_TOTAL",
      format: "currency",
      notas: "Saldo de tesorería neto generado puramente por la actividad operativa desde el inicio de los registros. Consolida todos los cobros históricos menos todos los pagos históricos con impuestos incluidos."
    }),

    Object.freeze({
      id: "SEPARADOR_2",
      label: "", // Déjalo en blanco
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 3: CAPITAL CIRCULANTE (Cuentas por Cobrar y Pagar)
    // ==========================================================================

    Object.freeze({
      id: "PENDIENTE_COBRO",
      label: "Cuentas por cobrar (Total)",
      // Suma la columna G (Total) si la columna J (Pagado) es "NO"
      formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO") + SUMIFS(Abonos!G2:G, Abonos!J2:J, "NO")',
      format: "currency",
      notas: "Saldo total de facturas emitidas a clientes pendientes de cobro, consolidado con abonos pendientes. Incluye facturas dentro de plazo y vencidas."
    }),

    Object.freeze({
      id: "PENDIENTE_PAGO",
      label: "Cuentas por pagar (Total)",
      // Suma la columna G (Total) de Compras y Gastos si la columna J (Pagado) es "NO"[cite: 2]
      formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "NO") + SUMIFS(Gastos!G2:G, Gastos!J2:J, "NO")',
      format: "currency",
      notas: "Saldo total de deuda comercial y compromisos adquiridos con proveedores y acreedores que aún no han sido pagados."
    }),

    Object.freeze({
      id: "POSICION_NETA",
      label: "Posición comercial neta",
      // Fórmula optimizada reutilizando métricas ya calculadas
      formula: '=PENDIENTE_COBRO - PENDIENTE_PAGO',
      format: "currency",
      notas: "Diferencia entre los derechos de cobro y las obligaciones de pago comerciales. Un saldo positivo indica que a la empresa le deben más de lo que debe."
    }),

    Object.freeze({
      id: "MOROSIDAD_CLIENTES",
      label: "Deuda de clientes vencida (Morosidad)",
      // Suma si Pagado es "NO" y la columna I (Vencimiento) es menor a la fecha de hoy[cite: 2]
      formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO", Ventas!I2:I, "<"&TODAY())',
      format: "currency",
      notas: "Importe total de las facturas de ventas pendientes de cobro cuya fecha de vencimiento ya ha expirado. Representa un riesgo directo para la liquidez."
    }),

    Object.freeze({
      id: "RATIO_MOROSIDAD",
      label: "Ratio de morosidad comercial",
      formula: "=IFERROR(MOROSIDAD_CLIENTES / PENDIENTE_COBRO, 0)",
      format: "percentage",
      notas: "Porcentaje de las cuentas por cobrar que se encuentra vencido. Un ratio elevado evidencia problemas en las políticas de cobro o en la solvencia de los clientes."
    }),

    Object.freeze({
      id: "SEPARADOR_3",
      label: "", // Déjalo en blanco
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),

    // ==========================================================================
    // BLOQUE 4: IMPUESTOS Y OBLIGACIONES
    // ==========================================================================

    Object.freeze({
      id: "IVA_NETO",
      label: "Saldo de IVA estimado (Trimestre en curso)",
      formula: '=IF(CFG_TAX_IVA_REGIME="Exento",0,SUMIFS(Ventas!F2:F,Ventas!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Ventas!C2:C,"<="&TODAY())+SUMIFS(Abonos!F2:F,Abonos!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Abonos!C2:C,"<="&TODAY())-(SUMIFS(Compras!F2:F,Compras!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Compras!C2:C,"<="&TODAY())+SUMIFS(Gastos!F2:F,Gastos!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Gastos!C2:C,"<="&TODAY()))*CFG_TAX_IVA_PRORATA)',
      format: "currency",
      notas: "Diferencia acumulada entre el IVA repercutido (ventas) y el soportado (compras/gastos) durante el trimestre actual. Refleja la cuota estimada a liquidar en el próximo Modelo 303."
    }),

    Object.freeze({
      id: "RETENCIONES_IRPF_MES",
      label: "Retenciones de IRPF estimadas (Media mensual)",
      formula: monthlyEquivalentFormula_("Gastos Fijos", null, "'Gastos Fijos'!$I$2:$I*'Gastos Fijos'!$K$2:$K"),
      format: "currency",
      notas: "Estimación mensual de las retenciones practicadas a profesionales independientes o arrendadores según el catálogo de Gastos Fijos."
    }),

    Object.freeze({
      id: "RETENCIONES_IRPF_TRIMESTRE",
      label: "Retenciones de IRPF a ingresar (Trimestre en curso)",
      formula: "=RETENCIONES_IRPF_MES * 3",
      format: "currency",
      notas: "Proyección trimestral de las retenciones de IRPF exigibles en el Modelo 111/115. Al ser dinero retenido a terceros, no constituye caja libre para la empresa."
    }),

    Object.freeze({
      id: "PROVISION_SOCIEDADES",
      label: "Provisión Impuesto de Sociedades (Ejercicio en curso)",
      formula: "=MAX(0,(RESULTADO_OPERATIVO-CFG_PENDING_CORPORATE_TAX_BASE)*CFG_TAX_CORPORATE-CFG_PENDING_TAX_DEDUCTIONS)",
      format: "currency",
      notas: "Reserva fiscal calculada sobre el beneficio operativo del año en curso. Deduce automáticamente las Bases Imponibles Negativas (BINs) y deducciones pendientes configuradas en Ajustes."
    }),

    Object.freeze({
      id: "IMPUESTOS_PENDIENTES",
      label: "Reserva total de impuestos (Pasivo estimado)",
      formula: "=MAX(0,IVA_NETO-CFG_PENDING_IVA)+RETENCIONES_IRPF_TRIMESTRE+PROVISION_SOCIEDADES",
      format: "currency",
      notas: "Suma consolidada de todas las obligaciones tributarias latentes (IVA a pagar neto de remanentes, retenciones y provisión del Impuesto de Sociedades). Liquidez que debe reservarse obligatoriamente."
    }),

    Object.freeze({
      id: "SEPARADOR_4",
      label: "", // Déjalo en blanco
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),

    // ==========================================================================
    // BLOQUE 5: MÉTRICAS BASE INTERNAS (Acumulados históricos)
    // No visibles por defecto en el Dashboard. Actúan como motores de cálculo
    // sin filtros de fecha para alimentar otras fórmulas y proyecciones.
    // ==========================================================================

    Object.freeze({
      id: "VENTAS_COBRADAS_BASE",
      label: "Ventas históricas cobradas (Base Imponible)",
      formula: '=SUMIFS(Ventas!E2:E, Ventas!J2:J, "SÍ")',
      format: "currency",
      notas: "Acumulado histórico de todo el volumen de ventas que ya ha sido cobrado, excluyendo impuestos. Uso interno del motor."
    }),

    Object.freeze({
      id: "COMPRAS_PAGADAS_BASE",
      label: "Compras históricas pagadas (Base Imponible)",
      formula: '=SUMIFS(Compras!E2:E, Compras!J2:J, "SÍ")',
      format: "currency",
      notas: "Acumulado histórico de todas las compras a proveedores que ya han sido pagadas, excluyendo impuestos. Uso interno del motor."
    }),

    Object.freeze({
      id: "ABONOS_PAGADOS_BASE",
      label: "Devoluciones históricas pagadas (Base Imponible)",
      formula: '=SUMIFS(Abonos!E2:E, Abonos!J2:J, "SÍ")',
      format: "currency",
      notas: "Acumulado histórico de todos los abonos a clientes que ya han sido liquidados, excluyendo impuestos. Como minora la facturación, se computa como valor negativo."
    }),

    Object.freeze({
      id: "GASTOS_PAGADOS_BASE",
      label: "Gastos operativos históricos pagados (Base Imponible)",
      formula: '=SUMIFS(Gastos!E2:E, Gastos!J2:J, "SÍ")',
      format: "currency",
      notas: "Acumulado histórico de todos los gastos de explotación corrientes ya pagados, excluyendo impuestos. Uso interno del motor."
    }),

    Object.freeze({
      id: "VENTAS_COBRADAS_TOTAL",
      label: "Cobros históricos por ventas (Total con IVA)",
      formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "SÍ")',
      format: "currency",
      notas: "Total histórico de liquidez real ingresada por facturas de ventas, impuestos incluidos. Uso interno del motor."
    }),

    Object.freeze({
      id: "COMPRAS_PAGADAS_TOTAL",
      label: "Pagos históricos a proveedores (Total con IVA)",
      formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "SÍ")',
      format: "currency",
      notas: "Total histórico de liquidez real consumida en pagar facturas de compras, impuestos incluidos. Uso interno del motor."
    }),

    Object.freeze({
      id: "ABONOS_PAGADOS_TOTAL",
      label: "Pagos históricos por devoluciones (Total con IVA)",
      formula: '=SUMIFS(Abonos!G2:G, Abonos!J2:J, "SÍ")',
      format: "currency",
      notas: "Total histórico de liquidez real devuelta a los clientes por facturas de abono, impuestos incluidos. Valor negativo."
    }),

    Object.freeze({
      id: "GASTOS_PAGADOS_TOTAL",
      label: "Pagos históricos por gastos operativos (Total con IVA)",
      formula: '=SUMIFS(Gastos!G2:G, Gastos!J2:J, "SÍ")',
      format: "currency",
      notas: "Total histórico de liquidez real salida de tesorería para pagar gastos corrientes, impuestos incluidos. Uso interno del motor."
    }),

    Object.freeze({
      id: "PAGADO_TOTAL",
      label: "Total histórico de pagos operativos (Total con IVA)",
      formula: "=COMPRAS_PAGADAS_TOTAL + GASTOS_PAGADOS_TOTAL",
      format: "currency",
      notas: "Suma histórica consolidada de todas las salidas de caja operativas desde el inicio de los registros (compras más gastos)."
    }),

    Object.freeze({
      id: "TOTAL_COMPRAS",
      label: "Volumen histórico de compras (Base Imponible)",
      formula: "=SUM(Compras!E2:E)",
      format: "currency",
      notas: "Suma absoluta de todas las facturas de compra registradas en el sistema (estén pagadas o pendientes), excluyendo impuestos."
    }),

    Object.freeze({
      id: "TOTAL_GASTOS",
      label: "Volumen histórico de gastos (Base Imponible)",
      formula: "=SUM(Gastos!E2:E)",
      format: "currency",
      notas: "Suma absoluta de todos los gastos operativos registrados en el sistema (estén pagados o pendientes), excluyendo impuestos."
    }),

    // ==========================================================================
    // BLOQUE 6: FLUJO DE CAJA POR ACTIVIDAD (FCO / FCI / FCF / FCL)
    // Usa las 5 bases maestras (Gastos Fijos, Ingresos Recurentes, Equipo, Bancos, Ajustes de Saldo)
    // clasificadas por su columna "Tipo de Flujo" (Operativo / Inversión / Financiación).
    // ==========================================================================

    Object.freeze({
      id: "NOMINAS_MES",
      label: "Coste de personal vigente (Media mensual)",
      formula: '=SUMIFS(Equipo!L2:L,Equipo!A2:A,"SÍ",Equipo!G2:G,"<="&TODAY(),Equipo!H2:H,"")+SUMIFS(Equipo!L2:L,Equipo!A2:A,"SÍ",Equipo!G2:G,"<="&TODAY(),Equipo!H2:H,">="&TODAY())',
      format: "currency",
      notas: "Coste total estimado de las nóminas activas a día de hoy. Incluye salarios, Seguridad Social a cargo de la empresa y prorratas de pagas extra."
    }),

    Object.freeze({
      id: "GASTOS_FIJOS_MES_OPERATIVO",
      label: "Gastos fijos operativos (Media mensual)",
      formula: monthlyEquivalentFormula_("Gastos Fijos", "Operativo"),
      format: "currency",
      notas: "Equivalente mensual de todos los gastos fijos recurrentes clasificados como operativos (ej. alquileres, gestoría, suscripciones SaaS)."
    }),

    Object.freeze({
      id: "GASTOS_FIJOS_MES_INVERSION",
      label: "Gastos fijos de inversión (Media mensual)",
      formula: monthlyEquivalentFormula_("Gastos Fijos", "Inversión"),
      format: "currency",
      notas: "Equivalente mensual de los compromisos recurrentes destinados a inversión (ej. compras a plazos de maquinaria o equipos informáticos)."
    }),

    Object.freeze({
      id: "GASTOS_FIJOS_MES_FINANCIACION",
      label: "Gastos fijos de financiación (Media mensual)",
      formula: monthlyEquivalentFormula_("Gastos Fijos", "Financiación"),
      format: "currency",
      notas: "Equivalente mensual de las salidas recurrentes por financiación (ej. cuotas de préstamos, leasing o renting)."
    }),

    Object.freeze({
      id: "INGRESOS_FIJOS_MES_OPERATIVO",
      label: "Ingresos recurrentes operativos (Media mensual)",
      formula: monthlyEquivalentFormula_("Ingresos Recurentes", "Operativo"),
      format: "currency",
      notas: "Equivalente mensual de las entradas recurrentes generadas por la actividad principal (ej. igualas mensuales, cuotas de mantenimiento)."
    }),

    Object.freeze({
      id: "INGRESOS_FIJOS_MES_INVERSION",
      label: "Ingresos recurrentes de inversión (Media mensual)",
      formula: monthlyEquivalentFormula_("Ingresos Recurentes", "Inversión"),
      format: "currency",
      notas: "Equivalente mensual de las entradas recurrentes provenientes de desinversiones o rentas de activos inmovilizados."
    }),

    Object.freeze({
      id: "INGRESOS_FIJOS_MES_FINANCIACION",
      label: "Ingresos recurrentes de financiación (Media mensual)",
      formula: monthlyEquivalentFormula_("Ingresos Recurentes", "Financiación"),
      format: "currency",
      notas: "Equivalente mensual de las entradas recurrentes vinculadas a estructura financiera."
    }),

    Object.freeze({
      id: "COSTE_ESTRUCTURA_MES",
      label: "Coste fijo de estructura (Mes actual)",
      formula: "=GASTOS_FIJOS_MES_OPERATIVO+NOMINAS_MES",
      format: "currency",
      notas: "Suma de los gastos fijos operativos y el coste del equipo. Representa la carga estructural mínima para mantener el negocio abierto cada mes."
    }),

    Object.freeze({
      id: "RESULTADO_RECURRENTE_MES",
      label: "Resultado recurrente (Mes actual)",
      formula: "=INGRESOS_FIJOS_MES_OPERATIVO-COSTE_ESTRUCTURA_MES",
      format: "currency",
      notas: "Diferencia entre los ingresos recurrentes operativos y el coste fijo de estructura. Un valor positivo indica que los costes fijos están cubiertos con ingresos seguros."
    }),

    Object.freeze({
      id: "COBERTURA_ESTRUCTURA",
      label: "Cobertura de costes fijos (Mes actual)",
      formula: "=IFERROR(INGRESOS_FIJOS_MES_OPERATIVO/COSTE_ESTRUCTURA_MES,0)",
      format: "percentage",
      notas: "Porcentaje del coste estructural que se paga exclusivamente con ingresos recurrentes. Un ratio superior al 100% asegura una alta estabilidad financiera."
    }),

    Object.freeze({
      id: "BALANCE_OPERATIVO_MES",
      label: "Ajustes externos operativos (Mes actual)",
      formula: balanceAdjustmentFormula_("Operativo"),
      format: "currency",
      notas: "Movimientos manuales de tesorería clasificados como operativos (ej. regularizaciones de caja o subvenciones a la explotación) realizados durante el mes actual."
    }),

    Object.freeze({
      id: "BALANCE_INVERSION_ACUM",
      label: "Ajustes externos de inversión (Mes actual)",
      formula: balanceAdjustmentFormula_("Inversión"),
      format: "currency",
      notas: "Movimientos manuales de tesorería destinados a inversión (ej. compra o venta puntual de inmovilizado) registrados durante el mes actual."
    }),

    Object.freeze({
      id: "BALANCE_FINANCIACION_ACUM",
      label: "Ajustes externos de financiación (Mes actual)",
      formula: balanceAdjustmentFormula_("Financiación"),
      format: "currency",
      notas: "Movimientos manuales de tesorería vinculados a financiación (ej. inyecciones de capital de socios o recepción de préstamos) durante el mes actual."
    }),

    Object.freeze({
      id: "FCO",
      label: "Flujo de Caja Operativo / FCO (Estimado mes)",
      formula: "=FLUJO_CAJA_MES+INGRESOS_FIJOS_MES_OPERATIVO-GASTOS_FIJOS_MES_OPERATIVO-NOMINAS_MES+BALANCE_OPERATIVO_MES",
      format: "currency",
      notas: "Liquidez generada por la actividad principal del negocio. Consolida cobros/pagos reales, estructura recurrente, nóminas y ajustes operativos."
    }),

    Object.freeze({
      id: "FCI",
      label: "Flujo de Caja de Inversión / FCI (Estimado mes)",
      formula: "=INGRESOS_FIJOS_MES_INVERSION - GASTOS_FIJOS_MES_INVERSION + BALANCE_INVERSION_ACUM",
      format: "currency",
      notas: "Liquidez destinada o proveniente de la capacidad productiva del negocio (adquisición/venta de activos, inmovilizado y ajustes de inversión)."
    }),

    Object.freeze({
      id: "FCF",
      label: "Flujo de Caja de Financiación / FCF (Estimado mes)",
      formula: "=INGRESOS_FIJOS_MES_FINANCIACION - GASTOS_FIJOS_MES_FINANCIACION + BALANCE_FINANCIACION_ACUM",
      format: "currency",
      notas: "Liquidez obtenida o devuelta a los financiadores (bancos o socios), consolidando cuotas de préstamos, aportaciones de capital y reparto de dividendos."
    }),

    Object.freeze({
      id: "FCL",
      label: "Flujo de Caja Libre / FCL (Estimado mes)",
      formula: "=FCO + FCI",
      format: "currency",
      notas: "Liquidez real disponible tras cubrir las operaciones (FCO) y las inversiones (FCI). Es la tesorería verdaderamente libre para pagar deuda o repartir dividendos."
    }),

    // ==========================================================================
    // BLOQUE 7: PULSO DEL MES ACTUAL (Caja, Rentabilidad y Solvencia)
    // ==========================================================================

    // ==========================================================================
    // 1. CONTEXTO TEMPORAL
    // ==========================================================================
    Object.freeze({
      id: "MES_ACTUAL",
      label: "Mes actual",
      formula: '=CHOOSE(MONTH(TODAY()), "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre")',
      format: "number",
      notas: "Nombre del mes en curso. Proporciona contexto temporal dinámico a los indicadores del panel."
    }),

    // ==========================================================================
    // 2. CRITERIO DE CAJA (Tesorería). Utiliza Totales con IVA
    // ==========================================================================
    Object.freeze({
      id: "COBROS_VENTAS_MES",
      label: "Cobros por ventas (Mes actual)",
      formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "SÍ", Ventas!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Entradas reales de liquidez. Dinero ingresado en tesorería durante el mes actual por facturas de venta. Incluye impuestos."
    }),

    Object.freeze({
      id: "PAGOS_DEVOLUCIONES_MES",
      label: "Devoluciones a clientes (Mes actual)",
      formula: '=SUMIFS(Abonos!G2:G, Abonos!J2:J, "SÍ", Abonos!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Salidas reales de liquidez. Dinero devuelto a clientes durante el mes actual. Al representar una salida de caja, el sistema lo computa como valor negativo."
    }),

    Object.freeze({
      id: "COBROS_TOTALES_MES",
      label: "Cobros netos totales (Mes actual)",
      formula: '=COBROS_VENTAS_MES + PAGOS_DEVOLUCIONES_MES',
      format: "currency",
      notas: "Liquidez neta generada por operaciones comerciales durante el mes actual (Cobros por ventas menos devoluciones a clientes)."
    }),

    Object.freeze({
      id: "PAGOS_PROVEEDORES_MES",
      label: "Pagos a proveedores (Mes actual)",
      formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "SÍ", Compras!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Compras!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Salidas reales de liquidez. Dinero pagado a proveedores durante el mes actual por compras de mercancías o servicios. Incluye impuestos."
    }),

    Object.freeze({
      id: "PAGOS_GASTOS_MES",
      label: "Pagos por gastos operativos (Mes actual)",
      formula: '=SUMIFS(Gastos!G2:G, Gastos!J2:J, "SÍ", Gastos!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Gastos!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Salidas reales de liquidez. Dinero pagado durante el mes actual en gastos de explotación corrientes (suministros, tickets, etc.). Incluye impuestos."
    }),

    Object.freeze({
      id: "PAGOS_TOTALES_MES",
      label: "Pagos totales realizados (Mes actual)",
      formula: '=PAGOS_PROVEEDORES_MES + PAGOS_GASTOS_MES',
      format: "currency",
      notas: "Suma de todas las salidas de dinero durante el mes actual en concepto de pagos a proveedores y gastos operativos."
    }),

    Object.freeze({
      id: "FLUJO_CAJA_MES",
      label: "Flujo de caja real (Mes actual)",
      formula: "=COBROS_TOTALES_MES - PAGOS_TOTALES_MES",
      format: "currency",
      notas: "Variación neta de tesorería durante el mes actual. Indica si la actividad comercial ha generado liquidez (positivo) o consumido liquidez (negativo)."
    }),

    // ==========================================================================
    // 3. CRITERIO DE DEVENGO (P&L). Utiliza Bases Imponibles sin IVA
    // ==========================================================================
    Object.freeze({
      id: "INGRESOS_VENTAS_MES",
      label: "Ingresos por ventas (Mes actual)",
      formula: '=SUMIFS(Ventas!E2:E, Ventas!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Volumen de negocio facturado a clientes durante el mes actual, excluyendo impuestos (Criterio de devengo). Se registra por fecha de documento, independientemente de su cobro."
    }),

    Object.freeze({
      id: "INGRESOS_ABONOS_MES",
      label: "Abonos emitidos (Mes actual)",
      formula: '=SUMIFS(Abonos!E2:E, Abonos!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Facturación rectificativa o abonos emitidos a clientes durante el mes actual, excluyendo impuestos (Criterio de devengo). Al reducir la cifra de negocios, se computa como valor negativo."
    }),

    Object.freeze({
      id: "INCN_MES",
      label: "Importe neto de la cifra de negocios (Mes actual)",
      formula: '=INGRESOS_VENTAS_MES + INGRESOS_ABONOS_MES',
      format: "currency",
      notas: "Facturación real y definitiva durante el mes actual. Consolida los ingresos por ventas restando los abonos emitidos, excluyendo impuestos."
    }),

    Object.freeze({
      id: "APROVISIONAMIENTOS_MES",
      label: "Aprovisionamientos (Mes actual)",
      formula: '=SUMIFS(Compras!E2:E, Compras!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Compras!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Coste de las compras de mercaderías o materias primas facturadas durante el mes actual, excluyendo impuestos (Criterio de devengo)."
    }),

    Object.freeze({
      id: "GASTOS_EXPLOTACION_MES",
      label: "Gastos de explotación (Mes actual)",
      formula: '=SUMIFS(Gastos!E2:E, Gastos!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Gastos!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Gastos operativos corrientes y servicios exteriores contabilizados durante el mes actual, excluyendo impuestos (Criterio de devengo)."
    }),

    Object.freeze({
      id: "TOTAL_GASTOS_DEVENGADOS_MES",
      label: "Gastos devengados totales (Mes actual)",
      formula: '=APROVISIONAMIENTOS_MES + GASTOS_EXPLOTACION_MES',
      format: "currency",
      notas: "Suma de todos los costes y gastos imputables a la cuenta de resultados durante el mes actual (Aprovisionamientos más gastos de explotación), excluyendo impuestos."
    }),

    Object.freeze({
      id: "AJUSTE_EXISTENCIAS_MES",
      label: "Variación de existencias (Mes actual)",
      formula: '=SUMIFS(Inventario!C2:C, Inventario!A2:A, ">="&(EOMONTH(TODAY(),-1)+1), Inventario!A2:A, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Ajuste contable del valor del inventario al cierre del mes actual (Criterio de devengo). Un saldo positivo indica aumento de stock (actúa como ingreso), y un saldo negativo indica consumo de stock (actúa como gasto)."
    }),

    Object.freeze({
      id: "RESULTADO_OPERATIVO_MES",
      label: "Resultado operativo / EBITDA (Mes actual)",
      formula: '=INCN_MES - TOTAL_GASTOS_DEVENGADOS_MES + AJUSTE_EXISTENCIAS_MES',
      format: "currency",
      notas: "Beneficio bruto de explotación (Criterio de devengo). Representa la rentabilidad pura del negocio durante el mes actual, antes de impuestos, intereses y amortizaciones."
    }),

    Object.freeze({
      id: "MARGEN_OPERATIVO_MES",
      label: "Margen operativo (Mes actual)",
      // Corregida la referencia cruzada: de VENTAS_NETAS_MES a INCN_MES
      formula: "=IFERROR(RESULTADO_OPERATIVO_MES / INCN_MES, 0)",
      format: "percentage",
      notas: "Porcentaje de beneficio obtenido por cada euro facturado. Mide la eficiencia y rentabilidad directa de la actividad principal durante el mes actual."
    }),

    Object.freeze({
      id: "CONVERSION_CAJA_MES",
      label: "Conversión de beneficio a caja (Mes actual)",
      formula: "=IFERROR(FLUJO_CAJA_MES / RESULTADO_OPERATIVO_MES, 0)",
      format: "percentage",
      notas: "Porcentaje del beneficio contable que se ha transformado en liquidez real. Un valor bajo indica que se está facturando pero no cobrando al mismo ritmo durante el mes actual."
    }),

    Object.freeze({
      id: "PUNTO_MUERTO_VENTAS",
      label: "Punto muerto / Break-even (Mes actual)",
      formula: '=IF(OR(MARGEN_OPERATIVO_MES<=0, COSTE_ESTRUCTURA_MES<=0), 0, COSTE_ESTRUCTURA_MES / MARGEN_OPERATIVO_MES)',
      format: "currency",
      notas: "Facturación mínima requerida durante el mes actual para cubrir los costes fijos estructurales y no incurrir en pérdidas, asumiendo el margen operativo actual."
    }),

    Object.freeze({
      id: "SALDO_TRAS_PENDIENTES",
      label: "Saldo bancario proyectado (Tras pendientes)",
      formula: "=SALDO_BANCARIO + POSICION_NETA",
      format: "currency",
      notas: "Liquidez teórica de la empresa si, en este instante, cobrara todo lo que le deben y pagara todo lo que debe. Consolida el saldo bancario actual con la posición neta pendiente."
    })
  ]); // <-- Cierre del array METRICS


  // Exponemos la API protegida del motor
  return Object.freeze({
    metrics: METRICS,

    /**
     * Busca la definición de una métrica por su ID (ej. "SALDO_BANCARIO")
     * @param {string} id - El identificador de la métrica
     * @return {Object|undefined} La métrica encontrada o undefined
     */
    getById: (id) => METRICS.find(metric => metric.id === id)
  });
})();