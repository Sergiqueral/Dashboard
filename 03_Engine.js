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

  const METRICS = Object.freeze([
    // ==========================================================================
    // BLOQUE 1: SALDOS Y LIQUIDEZ (Bancos y Caja)
    // ==========================================================================
    Object.freeze({
      id: "SALDO_BANCARIO",
      label: "Saldo de Tesorería Actual",
      formula: '=SUMIFS(Bancos!F2:F, Bancos!A2:A, "SÍ")',
      format: "currency",
      notas: "Saldo de Tesorería Actual en bancos y caja"
    }),
    Object.freeze({ id: "CAJA_DISPONIBLE", label: "Caja Disponible Tras Impuestos", formula: "=SALDO_BANCARIO - IMPUESTOS_PENDIENTES", format: "currency" }),
    Object.freeze({ id: "LIQUIDEZ_TOTAL", label: "Liquidez Disponible con Crédito", formula: "=CAJA_DISPONIBLE + CFG_AVAILABLE_CREDIT", format: "currency" }),
    Object.freeze({ id: "GASTO_MENSUAL_PROMEDIO", label: "Consumo Mensual de Caja", formula: '=(SUMIFS(Compras!G2:G,Compras!J2:J,"SÍ",Compras!H2:H,">="&(TODAY()-90),Compras!H2:H,"<="&TODAY())+SUMIFS(Gastos!G2:G,Gastos!J2:J,"SÍ",Gastos!H2:H,">="&(TODAY()-90),Gastos!H2:H,"<="&TODAY()))/3 + GASTOS_FIJOS_MES_OPERATIVO + NOMINAS_MES', format: "currency" }),
    Object.freeze({ id: "RUNWAY_MESES", label: "Autonomía de Caja (Meses)", formula: "=IFERROR(CAJA_DISPONIBLE / GASTO_MENSUAL_PROMEDIO, 0)", format: "number" }),
    Object.freeze({ id: "COBERTURA_DEUDAS", label: "Cobertura de Pagos Pendientes", formula: "=IF(PENDIENTE_PAGO=0,IF(SALDO_BANCARIO+PENDIENTE_COBRO>0,1,0),(SALDO_BANCARIO+PENDIENTE_COBRO)/PENDIENTE_PAGO)", format: "percentage" }),

    Object.freeze({
      id: "SEPARADOR_1",
      label: "", // Déjalo en blanco o pon "----------------"
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 2: RENTABILIDAD Y SALUD DEL NEGOCIO
    // ==========================================================================
    Object.freeze({ id: "INICIO_EJERCICIO", label: "Inicio del Ejercicio Fiscal", formula: fiscalYearStartFormula, format: "date" }),
    Object.freeze({ id: "VENTAS_NETAS", label: "Ventas Netas (Ejercicio Actual)", formula: '=SUMIFS(Ventas!E2:E,Ventas!C2:C,">="&INICIO_EJERCICIO,Ventas!C2:C,"<="&TODAY())+SUMIFS(Abonos!E2:E,Abonos!C2:C,">="&INICIO_EJERCICIO,Abonos!C2:C,"<="&TODAY())', format: "currency" }),
    Object.freeze({ id: "AJUSTE_EXISTENCIAS_EJERCICIO", label: "Variación de Existencias (Ejercicio)", formula: '=SUMIFS(Inventario!C2:C,Inventario!A2:A,">="&INICIO_EJERCICIO,Inventario!A2:A,"<="&TODAY())', format: "currency" }),
    Object.freeze({ id: "RESULTADO_OPERATIVO", label: "Resultado Operativo (Ejercicio Actual)", formula: '=VENTAS_NETAS-SUMIFS(Compras!E2:E,Compras!C2:C,">="&INICIO_EJERCICIO,Compras!C2:C,"<="&TODAY())-SUMIFS(Gastos!E2:E,Gastos!C2:C,">="&INICIO_EJERCICIO,Gastos!C2:C,"<="&TODAY())+AJUSTE_EXISTENCIAS_EJERCICIO', format: "currency" }),
    Object.freeze({ id: "MARGEN_OPERATIVO", label: "Margen Operativo (Ejercicio)", formula: "=IFERROR(RESULTADO_OPERATIVO / VENTAS_NETAS, 0)", format: "percentage" }),
    Object.freeze({ id: "FLUJO_CAJA", label: "Flujo de Caja Real", formula: "=VENTAS_COBRADAS_TOTAL + ABONOS_COBRADOS_TOTAL - COMPRAS_PAGADAS_TOTAL - GASTOS_PAGADOS_TOTAL", format: "currency" }),

    Object.freeze({
      id: "SEPARADOR_2",
      label: "", // Déjalo en blanco o pon "----------------"
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 3: CAPITAL CIRCULANTE (Cuentas por Cobrar y Pagar)
    // ==========================================================================
    Object.freeze({ id: "POSICION_NETA", label: "Posición Pendiente Neta", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO") + SUMIFS(Abonos!G2:G, Abonos!J2:J, "NO") - SUMIFS(Compras!G2:G, Compras!J2:J, "NO") - SUMIFS(Gastos!G2:G, Gastos!J2:J, "NO")', format: "currency" }),
    Object.freeze({ id: "PENDIENTE_COBRO", label: "Pendiente de Cobro", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO") + SUMIFS(Abonos!G2:G, Abonos!J2:J, "NO")', format: "currency" }),
    Object.freeze({ id: "PENDIENTE_PAGO", label: "Pendiente de Pago", formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "NO") + SUMIFS(Gastos!G2:G, Gastos!J2:J, "NO")', format: "currency" }),
    Object.freeze({ id: "MOROSIDAD_CLIENTES", label: "Deuda Vencida (Morosos)", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO", Ventas!I2:I, "<"&TODAY())', format: "currency" }),
    Object.freeze({ id: "RATIO_MOROSIDAD", label: "Ratio de Morosidad", formula: "=IFERROR(MOROSIDAD_CLIENTES / PENDIENTE_COBRO, 0)", format: "percentage" }),

    Object.freeze({
      id: "SEPARADOR_3",
      label: "", // Déjalo en blanco o pon "----------------"
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 4: IMPUESTOS Y OBLIGACIONES
    // ==========================================================================
    Object.freeze({ id: "IVA_NETO", label: "Saldo IVA Estimado (Trimestre Actual)", formula: '=IF(CFG_TAX_IVA_REGIME="Exento",0,SUMIFS(Ventas!F2:F,Ventas!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Ventas!C2:C,"<="&TODAY())+SUMIFS(Abonos!F2:F,Abonos!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Abonos!C2:C,"<="&TODAY())-(SUMIFS(Compras!F2:F,Compras!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Compras!C2:C,"<="&TODAY())+SUMIFS(Gastos!F2:F,Gastos!C2:C,">="&(EOMONTH(TODAY(),-MOD(MONTH(TODAY())-1,3)-1)+1),Gastos!C2:C,"<="&TODAY()))*CFG_TAX_IVA_PRORATA)', format: "currency" }),
    Object.freeze({ id: "RETENCIONES_IRPF_MES", label: "Retenciones IRPF Estimadas (Mes)", formula: monthlyEquivalentFormula_("Gastos Fijos", null, "'Gastos Fijos'!$I$2:$I*'Gastos Fijos'!$K$2:$K"), format: "currency" }),
    Object.freeze({ id: "RETENCIONES_IRPF_TRIMESTRE", label: "Retenciones IRPF a Ingresar (Modelo 111)", formula: "=RETENCIONES_IRPF_MES * 3", format: "currency" }),
    Object.freeze({ id: "PROVISION_SOCIEDADES", label: "Provisión Impuesto de Sociedades", formula: "=MAX(0,(RESULTADO_OPERATIVO-CFG_PENDING_CORPORATE_TAX_BASE)*CFG_TAX_CORPORATE-CFG_PENDING_TAX_DEDUCTIONS)", format: "currency" }),
    Object.freeze({ id: "IMPUESTOS_PENDIENTES", label: "Impuestos Pendientes Estimados", formula: "=MAX(0,IVA_NETO-CFG_PENDING_IVA)+RETENCIONES_IRPF_TRIMESTRE+PROVISION_SOCIEDADES", format: "currency" }),

    Object.freeze({
      id: "SEPARADOR_4",
      label: "", // Déjalo en blanco o pon "----------------"
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 5: MÉTRICAS BASE INTERNAS (No visibles en Dashboard, usadas para cálculos)
    // ==========================================================================
    Object.freeze({ id: "VENTAS_COBRADAS_BASE", label: "Ventas Cobradas (Base)", formula: '=SUMIFS(Ventas!E2:E, Ventas!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "COMPRAS_PAGADAS_BASE", label: "Compras Pagadas (Base)", formula: '=SUMIFS(Compras!E2:E, Compras!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "ABONOS_PAGADOS_BASE", label: "Abonos Pagados (Base)", formula: '=SUMIFS(Abonos!E2:E, Abonos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "GASTOS_PAGADOS_BASE", label: "Gastos Pagados (Base)", formula: '=SUMIFS(Gastos!E2:E, Gastos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "VENTAS_COBRADAS_TOTAL", label: "Ventas Cobradas (Total)", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "COMPRAS_PAGADAS_TOTAL", label: "Compras Pagadas (Total)", formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "ABONOS_PAGADOS_TOTAL", label: "Abonos Pagados (Total)", formula: '=SUMIFS(Abonos!G2:G, Abonos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "GASTOS_PAGADOS_TOTAL", label: "Gastos Pagados (Total)", formula: '=SUMIFS(Gastos!G2:G, Gastos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "PAGADO_TOTAL", label: "Pagado (Total)", formula: "=COMPRAS_PAGADAS_TOTAL + GASTOS_PAGADOS_TOTAL", format: "currency" }),
    Object.freeze({ id: "TOTAL_COMPRAS", label: "Total Comprado (Base)", formula: "=SUM(Compras!E2:E)", format: "currency" }),
    Object.freeze({ id: "TOTAL_GASTOS", label: "Total Gastado (Base)", formula: "=SUM(Gastos!E2:E)", format: "currency" }),

    Object.freeze({
      id: "SEPARADOR_5",
      label: "", // Déjalo en blanco o pon "----------------"
      formula: '=""', // Fórmula inofensiva que devuelve una celda vacía
      format: "number",
      notas: ""
    }),
    // ==========================================================================
    // BLOQUE 6: FLUJO DE CAJA POR ACTIVIDAD (FCO / FCI / FCF / FCL)
    // Usa las 5 bases maestras (Gastos Fijos, Ingresos Recurentes, Equipo, Bancos, Ajustes de Saldo)
    // clasificadas por su columna "Tipo de Flujo" (Operativo / Inversión / Financiación).
    // ==========================================================================
    Object.freeze({ id: "NOMINAS_MES", label: "Coste Total de Personal (Media Mensual Vigente)", formula: '=SUMIFS(Equipo!L2:L,Equipo!A2:A,"SÍ",Equipo!G2:G,"<="&TODAY(),Equipo!H2:H,"")+SUMIFS(Equipo!L2:L,Equipo!A2:A,"SÍ",Equipo!G2:G,"<="&TODAY(),Equipo!H2:H,">="&TODAY())', format: "currency" }),

    Object.freeze({ id: "GASTOS_FIJOS_MES_OPERATIVO", label: "Gastos Fijos Operativos (Media Mensual)", formula: monthlyEquivalentFormula_("Gastos Fijos", "Operativo"), format: "currency" }),
    Object.freeze({ id: "GASTOS_FIJOS_MES_INVERSION", label: "Gastos Fijos de Inversión (Media Mensual)", formula: monthlyEquivalentFormula_("Gastos Fijos", "Inversión"), format: "currency" }),
    Object.freeze({ id: "GASTOS_FIJOS_MES_FINANCIACION", label: "Gastos Fijos de Financiación (Media Mensual)", formula: monthlyEquivalentFormula_("Gastos Fijos", "Financiación"), format: "currency" }),

    Object.freeze({ id: "INGRESOS_FIJOS_MES_OPERATIVO", label: "Ingresos Recurrentes Operativos (Media Mensual)", formula: monthlyEquivalentFormula_("Ingresos Recurentes", "Operativo"), format: "currency" }),
    Object.freeze({ id: "INGRESOS_FIJOS_MES_INVERSION", label: "Ingresos Recurrentes de Inversión (Media Mensual)", formula: monthlyEquivalentFormula_("Ingresos Recurentes", "Inversión"), format: "currency" }),
    Object.freeze({ id: "INGRESOS_FIJOS_MES_FINANCIACION", label: "Ingresos Recurrentes de Financiación (Media Mensual)", formula: monthlyEquivalentFormula_("Ingresos Recurentes", "Financiación"), format: "currency" }),
    Object.freeze({ id: "COSTE_ESTRUCTURA_MES", label: "Coste Fijo de Estructura (Mes)", formula: "=GASTOS_FIJOS_MES_OPERATIVO+NOMINAS_MES", format: "currency" }),
    Object.freeze({ id: "RESULTADO_RECURRENTE_MES", label: "Resultado Recurrente Mensual", formula: "=INGRESOS_FIJOS_MES_OPERATIVO-COSTE_ESTRUCTURA_MES", format: "currency" }),
    Object.freeze({ id: "COBERTURA_ESTRUCTURA", label: "Cobertura de Costes Fijos", formula: "=IFERROR(INGRESOS_FIJOS_MES_OPERATIVO/COSTE_ESTRUCTURA_MES,0)", format: "percentage" }),

    Object.freeze({ id: "BALANCE_OPERATIVO_MES", label: "Ajustes Operativos Externos (Mes)", formula: balanceAdjustmentFormula_("Operativo"), format: "currency" }),
    Object.freeze({ id: "BALANCE_INVERSION_ACUM", label: "Ajustes de Inversión Externos (Mes)", formula: balanceAdjustmentFormula_("Inversión"), format: "currency" }),
    Object.freeze({ id: "BALANCE_FINANCIACION_ACUM", label: "Ajustes de Financiación Externos (Mes)", formula: balanceAdjustmentFormula_("Financiación"), format: "currency" }),

    Object.freeze({
      id: "FCO",
      label: "Flujo de Caja Operativo Estimado (Mes)", formula: "=FLUJO_CAJA_MES+INGRESOS_FIJOS_MES_OPERATIVO-GASTOS_FIJOS_MES_OPERATIVO-NOMINAS_MES+BALANCE_OPERATIVO_MES", format: "currency"
    }),
    Object.freeze({ id: "FCI", label: "Flujo de Caja de Inversión (FCI)", formula: "=INGRESOS_FIJOS_MES_INVERSION - GASTOS_FIJOS_MES_INVERSION + BALANCE_INVERSION_ACUM", format: "currency" }),
    Object.freeze({ id: "FCF", label: "Flujo de Caja de Financiación (FCF)", formula: "=INGRESOS_FIJOS_MES_FINANCIACION - GASTOS_FIJOS_MES_FINANCIACION + BALANCE_FINANCIACION_ACUM", format: "currency" }),
    Object.freeze({ id: "FCL", label: "Flujo de Caja Libre (FCL)", formula: "=FCO + FCI", format: "currency" }),


    // ==========================================================================
    // BLOQUE 7: PULSO DEL MES ACTUAL (Caja, Rentabilidad y Solvencia)
    // Métricas acotadas al mes en curso: caja por Fecha pago (H), devengo por Fecha documento (C).
    // ==========================================================================
    Object.freeze({
      id: "MES_ACTUAL",
      label: "Mes en curso",
      formula: '=CHOOSE(MONTH(TODAY()), "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre")',
      format: "number",
      notas: "Devuelve de forma dinámica el nombre del mes en el que nos encontramos. Ideal para contextualizar métricas en tiempo real."
    }),

    Object.freeze({
      id: "COBROS_CLIENTES_MES",
      label: "Cobros de ventas (Mes actual)",
      formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "SÍ", Ventas!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Total ingresado por facturas de venta cuya fecha de cobro efectiva ha ocurrido dentro del mes en curso."
    }),

    Object.freeze({
      id: "PAGOS_CLIENTES_MES",
      label: "Devoluciones a clientes (Mes actual)",
      formula: '=SUMIFS(Abonos!G2:G, Abonos!J2:J, "SÍ", Abonos!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Total reembolsado a clientes por facturas de abono pagadas en el mes actual. Al ser salidas de caja, el sistema las trata como valores negativos."
    }),

    Object.freeze({
      id: "INGRESOS_REALIZADOS_MES",
      label: "Ingresos netos en caja (Mes actual)",
      formula: '=COBROS_CLIENTES_MES + PAGOS_CLIENTES_MES',
      format: "currency",
      notas: "Dinero real que ha entrado a la empresa este mes. Consolida los cobros de ventas restando las devoluciones."
    }),

    Object.freeze({
      id: "PAGOS_PROVEEDORES_MES",
      label: "Pagos a proveedores (Mes actual)",
      formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "SÍ", Compras!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Compras!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Total pagado por facturas de compra (mercancías o servicios) cuya fecha de pago efectiva pertenece al mes en curso."
    }),

    Object.freeze({
      id: "PAGOS_GASTOS_MES",
      label: "Pagos de gastos operativos (Mes actual)",
      formula: '=SUMIFS(Gastos!G2:G, Gastos!J2:J, "SÍ", Gastos!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Gastos!H2:H, "<="&EOMONTH(TODAY(),0))',
      format: "currency",
      notas: "Total pagado por tickets, suministros y gastos menores cuya fecha de pago entra dentro del mes en curso."
    }),

    Object.freeze({
      id: "EGRESOS_REALIZADOS_MES",
      label: "Egresos totales en caja (Mes actual)",
      formula: '=PAGOS_PROVEEDORES_MES + PAGOS_GASTOS_MES',
      format: "currency",
      notas: "Dinero real que ha salido de la empresa este mes. Suma todos los pagos realizados por compras a proveedores y gastos operativos."
    }),

    Object.freeze({
      id: "FLUJO_CAJA_MES",
      label: "Flujo de caja real (Mes actual)",
      formula: "=INGRESOS_REALIZADOS_MES - EGRESOS_REALIZADOS_MES",
      format: "currency",
      notas: "Diferencia neta entre los ingresos y los egresos de este mes. Si es positivo, la empresa ha generado caja; si es negativo, ha consumido caja."
    }),

    Object.freeze({
      id: "VENTAS_CLIENTES_MES",
      label: "Facturas de venta a clientes mes actual",
      formula: '=SUMIFS(Ventas!E2:E, Ventas!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency"
    }),

    Object.freeze({
      id: "ABONOS_CLIENTES_MES",
      label: "Facturas de abonos a Clientes mes actual",
      formula: '=SUMIFS(Abonos!E2:E, Abonos!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency"
    }),

    Object.freeze({
      id: "VENTAS_NETAS_MES",
      label: "Ventas netas mes actual (Ventas - abonos))",
      formula: '=SUMIFS(Ventas!E2:E, Ventas!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!C2:C, "<="&EOMONTH(TODAY(),0)) + SUMIFS(Abonos!E2:E, Abonos!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!C2:C, "<="&EOMONTH(TODAY(),0))',
      format: "currency"
    }),

    Object.freeze({ id: "AJUSTE_EXISTENCIAS_MES", label: "Variación de Existencias (Mes Actual)", formula: '=SUMIFS(Inventario!C2:C,Inventario!A2:A,">="&(EOMONTH(TODAY(),-1)+1),Inventario!A2:A,"<="&EOMONTH(TODAY(),0))', format: "currency" }),
    Object.freeze({ id: "RESULTADO_OPERATIVO_MES", label: "Resultado Operativo (Mes Actual)", formula: '=VENTAS_NETAS_MES-SUMIFS(Compras!E2:E,Compras!C2:C,">="&(EOMONTH(TODAY(),-1)+1),Compras!C2:C,"<="&EOMONTH(TODAY(),0))-SUMIFS(Gastos!E2:E,Gastos!C2:C,">="&(EOMONTH(TODAY(),-1)+1),Gastos!C2:C,"<="&EOMONTH(TODAY(),0))+AJUSTE_EXISTENCIAS_MES', format: "currency" }),
    Object.freeze({ id: "MARGEN_OPERATIVO_MES", label: "Margen Operativo (Mes Actual)", formula: "=IFERROR(RESULTADO_OPERATIVO_MES / VENTAS_NETAS_MES, 0)", format: "percentage" }),
    Object.freeze({ id: "CONVERSION_CAJA_MES", label: "Conversión de Beneficio a Caja (Mes)", formula: "=IFERROR(FLUJO_CAJA_MES / RESULTADO_OPERATIVO_MES, 0)", format: "percentage" }),
    Object.freeze({ id: "PUNTO_MUERTO_VENTAS", label: "Punto Muerto (Ventas Mínimas Mensuales)", formula: '=IF(OR(MARGEN_OPERATIVO_MES<=0,COSTE_ESTRUCTURA_MES<=0),0,COSTE_ESTRUCTURA_MES/MARGEN_OPERATIVO_MES)', format: "currency" }),
    Object.freeze({ id: "SALDO_TRAS_PENDIENTES", label: "Saldo Tras Pendientes", formula: "=SALDO_BANCARIO + POSICION_NETA", format: "currency" })
  ]);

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