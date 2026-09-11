/**
 * 03_Engine.js
 * Nivel: Capa de Dominio (Configuración y Modelos)
 * Responsabilidad: Catálogo declarativo del Motor de Cálculo (Fórmulas Nativas US English).
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const Engine = (function () {
  const METRICS = Object.freeze([
    // ==========================================================================
    // BLOQUE 1: SALDOS Y LIQUIDEZ (Bancos y Caja)
    // ==========================================================================
    Object.freeze({ id: "SALDO_BANCARIO", label: "Saldo de Tesorería Actual", formula: '=SUMIFS(Bancos!E2:E, Bancos!A2:A, "SÍ")', format: "currency" }),
    Object.freeze({ id: "CAJA_TEORICA", label: "Caja Teórica (Calculada)", formula: '=SALDO_BANCARIO + SUM(\'Ajustes de Saldo\'!G2:G) - SUMIFS(\'Ajustes de Saldo\'!G2:G, \'Ajustes de Saldo\'!E2:E, "<>", \'Ajustes de Saldo\'!F2:F, "<>") + VENTAS_COBRADAS_TOTAL + ABONOS_COBRADOS_TOTAL - COMPRAS_PAGADAS_TOTAL - GASTOS_PAGADOS_TOTAL', format: "currency" }),
    Object.freeze({ id: "CAJA_DISPONIBLE", label: "Caja Disponible Real", formula: "=CAJA_TEORICA - MAX(0, IVA_NETO)", format: "currency" }),
    Object.freeze({ id: "GASTO_MENSUAL_PROMEDIO", label: "Gasto Mensual Real (Últimos 3 Meses + Fijos)", formula: '=(SUMIFS(Compras!G2:G,Compras!J2:J,"SÍ",Compras!H2:H,">="&(TODAY()-90))+SUMIFS(Gastos!G2:G,Gastos!J2:J,"SÍ",Gastos!H2:H,">="&(TODAY()-90)))/3 + GASTOS_FIJOS_MES_OPERATIVO + GASTOS_FIJOS_MES_INVERSION + GASTOS_FIJOS_MES_FINANCIACION + NOMINAS_MES', format: "currency" }),
    Object.freeze({ id: "RUNWAY_MESES", label: "Autonomía de Caja (Meses)", formula: "=IFERROR(CAJA_DISPONIBLE / GASTO_MENSUAL_PROMEDIO, 0)", format: "number" }),
    Object.freeze({ id: "DESCUADRE_CAJA", label: "Descuadre vs Bancos", formula: "=SALDO_BANCARIO - CAJA_TEORICA", format: "currency" }),

    // ==========================================================================
    // BLOQUE 2: RENTABILIDAD Y SALUD DEL NEGOCIO
    // ==========================================================================
    Object.freeze({ id: "VENTAS_NETAS", label: "Ventas Netas", formula: "=SUM(Ventas!E2:E) + SUM(Abonos!E2:E)", format: "currency" }),
    Object.freeze({ id: "RESULTADO_OPERATIVO", label: "Resultado Operativo (EBITDA)", formula: "=SUM(Ventas!E2:E) + SUM(Abonos!E2:E) - SUM(Compras!E2:E) - SUM(Gastos!E2:E)", format: "currency" }),
    Object.freeze({ id: "MARGEN_OPERATIVO", label: "Margen Operativo (%)", formula: "=IFERROR((SUM(Ventas!E2:E) + SUM(Abonos!E2:E) - SUM(Compras!E2:E) - SUM(Gastos!E2:E)) / (SUM(Ventas!E2:E) + SUM(Abonos!E2:E)), 0)", format: "percentage" }),
    Object.freeze({ id: "FLUJO_CAJA", label: "Flujo de Caja Real", formula: "=VENTAS_COBRADAS_TOTAL + ABONOS_COBRADOS_TOTAL - COMPRAS_PAGADAS_TOTAL - GASTOS_PAGADOS_TOTAL", format: "currency" }),

    // ==========================================================================
    // BLOQUE 3: CAPITAL CIRCULANTE (Cuentas por Cobrar y Pagar)
    // ==========================================================================
    Object.freeze({ id: "POSICION_NETA", label: "Posición Pendiente Neta", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO") + SUMIFS(Abonos!G2:G, Abonos!J2:J, "NO") - SUMIFS(Compras!G2:G, Compras!J2:J, "NO") - SUMIFS(Gastos!G2:G, Gastos!J2:J, "NO")', format: "currency" }),
    Object.freeze({ id: "PENDIENTE_COBRO", label: "Pendiente de Cobro", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO") + SUMIFS(Abonos!G2:G, Abonos!J2:J, "NO")', format: "currency" }),
    Object.freeze({ id: "PENDIENTE_PAGO", label: "Pendiente de Pago", formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "NO") + SUMIFS(Gastos!G2:G, Gastos!J2:J, "NO")', format: "currency" }),
    Object.freeze({ id: "MOROSIDAD_CLIENTES", label: "Deuda Vencida (Morosos)", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "NO", Ventas!I2:I, "<"&TODAY())', format: "currency" }),
    Object.freeze({ id: "RATIO_MOROSIDAD", label: "Ratio de Morosidad", formula: "=IFERROR(MOROSIDAD_CLIENTES / PENDIENTE_COBRO, 0)", format: "percentage" }),

    // ==========================================================================
    // BLOQUE 4: IMPUESTOS Y OBLIGACIONES
    // ==========================================================================
    Object.freeze({ id: "IVA_NETO", label: "Saldo IVA (Trimestre)", formula: "=(SUM(Ventas!F2:F) + SUM(Abonos!F2:F)) - SUM(Compras!F2:F)", format: "currency" }),
    Object.freeze({ id: "RETENCIONES_IRPF_MES", label: "Retenciones IRPF Practicadas (Mes)", formula: '=SUMPRODUCT((\'Gastos Fijos\'!$A$2:$A="SÍ")*(\'Gastos Fijos\'!$F$2:$F="Mensual")*(\'Gastos Fijos\'!$I$2:$I)*(\'Gastos Fijos\'!$K$2:$K))+SUMPRODUCT((\'Gastos Fijos\'!$A$2:$A="SÍ")*(\'Gastos Fijos\'!$F$2:$F="Trimestral")*(\'Gastos Fijos\'!$I$2:$I)*(\'Gastos Fijos\'!$K$2:$K))/3+SUMPRODUCT((\'Gastos Fijos\'!$A$2:$A="SÍ")*(\'Gastos Fijos\'!$F$2:$F="Anual")*(\'Gastos Fijos\'!$I$2:$I)*(\'Gastos Fijos\'!$K$2:$K))/12', format: "currency" }),
    Object.freeze({ id: "RETENCIONES_IRPF_TRIMESTRE", label: "Retenciones IRPF a Ingresar (Modelo 111)", formula: "=RETENCIONES_IRPF_MES * 3", format: "currency" }),
    Object.freeze({ id: "PROVISION_SOCIEDADES", label: "Provisión Impuesto de Sociedades", formula: "=MAX(0, (RESULTADO_OPERATIVO - CFG_PENDING_CORPORATE_TAX_BASE) * CFG_TAX_CORPORATE)", format: "currency" }),
    Object.freeze({ id: "IMPUESTOS_PENDIENTES", label: "Impuestos Pendientes (IVA + IRPF + Sociedades)", formula: "=MAX(0, IVA_NETO - CFG_PENDING_IVA) + RETENCIONES_IRPF_TRIMESTRE + PROVISION_SOCIEDADES", format: "currency" }),

    // ==========================================================================
    // BLOQUE 5: MÉTRICAS BASE INTERNAS (No visibles en Dashboard, usadas para cálculos)
    // ==========================================================================
    Object.freeze({ id: "VENTAS_COBRADAS_BASE", label: "Ventas Cobradas (Base)", formula: '=SUMIFS(Ventas!E2:E, Ventas!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "COMPRAS_PAGADAS_BASE", label: "Compras Pagadas (Base)", formula: '=SUMIFS(Compras!E2:E, Compras!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "ABONOS_COBRADOS_BASE", label: "Abonos Cobrados (Base)", formula: '=SUMIFS(Abonos!E2:E, Abonos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "GASTOS_PAGADOS_BASE", label: "Gastos Pagados (Base)", formula: '=SUMIFS(Gastos!E2:E, Gastos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "VENTAS_COBRADAS_TOTAL", label: "Ventas Cobradas (Total)", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "COMPRAS_PAGADAS_TOTAL", label: "Compras Pagadas (Total)", formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "ABONOS_COBRADOS_TOTAL", label: "Abonos Cobrados (Total)", formula: '=SUMIFS(Abonos!G2:G, Abonos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "GASTOS_PAGADOS_TOTAL", label: "Gastos Pagados (Total)", formula: '=SUMIFS(Gastos!G2:G, Gastos!J2:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "PAGADO_TOTAL", label: "Pagado (Total)", formula: "=COMPRAS_PAGADAS_TOTAL + GASTOS_PAGADOS_TOTAL", format: "currency" }),
    Object.freeze({ id: "TOTAL_COMPRAS", label: "Total Comprado (Base)", formula: "=SUM(Compras!E2:E)", format: "currency" }),
    Object.freeze({ id: "TOTAL_GASTOS", label: "Total Gastado (Base)", formula: "=SUM(Gastos!E2:E)", format: "currency" }),

    // ==========================================================================
    // BLOQUE 6: FLUJO DE CAJA POR ACTIVIDAD (FCO / FCI / FCF / FCL)
    // Usa las 5 bases maestras (Gastos Fijos, Ingresos Recurentes, Equipo, Bancos, Ajustes de Saldo)
    // clasificadas por su columna "Tipo de Flujo" (Operativo / Inversión / Financiación).
    // ==========================================================================
    Object.freeze({ id: "NOMINAS_MES", label: "Nóminas (Coste Mensual Vigente)", formula: '=SUMIFS(Equipo!L2:L, Equipo!A2:A, "SÍ", Equipo!G2:G, "<="&TODAY()) - SUMIFS(Equipo!L2:L, Equipo!A2:A, "SÍ", Equipo!G2:G, "<="&TODAY(), Equipo!H2:H, "<"&TODAY())', format: "currency" }),

    Object.freeze({ id: "GASTOS_FIJOS_MES_OPERATIVO", label: "Gastos Fijos Operativos (Mes)", formula: '=SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Operativo",\'Gastos Fijos\'!$F$2:$F,"Mensual")+SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Operativo",\'Gastos Fijos\'!$F$2:$F,"Trimestral")/3+SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Operativo",\'Gastos Fijos\'!$F$2:$F,"Anual")/12', format: "currency" }),
    Object.freeze({ id: "GASTOS_FIJOS_MES_INVERSION", label: "Gastos Fijos de Inversión (Mes)", formula: '=SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Inversión",\'Gastos Fijos\'!$F$2:$F,"Mensual")+SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Inversión",\'Gastos Fijos\'!$F$2:$F,"Trimestral")/3+SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Inversión",\'Gastos Fijos\'!$F$2:$F,"Anual")/12', format: "currency" }),
    Object.freeze({ id: "GASTOS_FIJOS_MES_FINANCIACION", label: "Gastos Fijos de Financiación (Mes)", formula: '=SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Financiación",\'Gastos Fijos\'!$F$2:$F,"Mensual")+SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Financiación",\'Gastos Fijos\'!$F$2:$F,"Trimestral")/3+SUMIFS(\'Gastos Fijos\'!$L$2:$L,\'Gastos Fijos\'!$A$2:$A,"SÍ",\'Gastos Fijos\'!$D$2:$D,"Financiación",\'Gastos Fijos\'!$F$2:$F,"Anual")/12', format: "currency" }),

    Object.freeze({ id: "INGRESOS_FIJOS_MES_OPERATIVO", label: "Ingresos Recurentes Operativos (Mes)", formula: '=SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Operativo",\'Ingresos Recurentes\'!$F$2:$F,"Mensual")+SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Operativo",\'Ingresos Recurentes\'!$F$2:$F,"Trimestral")/3+SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Operativo",\'Ingresos Recurentes\'!$F$2:$F,"Anual")/12', format: "currency" }),
    Object.freeze({ id: "INGRESOS_FIJOS_MES_INVERSION", label: "Ingresos Recurentes de Inversión (Mes)", formula: '=SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Inversión",\'Ingresos Recurentes\'!$F$2:$F,"Mensual")+SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Inversión",\'Ingresos Recurentes\'!$F$2:$F,"Trimestral")/3+SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Inversión",\'Ingresos Recurentes\'!$F$2:$F,"Anual")/12', format: "currency" }),
    Object.freeze({ id: "INGRESOS_FIJOS_MES_FINANCIACION", label: "Ingresos Recurentes de Financiación (Mes)", formula: '=SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Financiación",\'Ingresos Recurentes\'!$F$2:$F,"Mensual")+SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Financiación",\'Ingresos Recurentes\'!$F$2:$F,"Trimestral")/3+SUMIFS(\'Ingresos Recurentes\'!$L$2:$L,\'Ingresos Recurentes\'!$A$2:$A,"SÍ",\'Ingresos Recurentes\'!$D$2:$D,"Financiación",\'Ingresos Recurentes\'!$F$2:$F,"Anual")/12', format: "currency" }),

    Object.freeze({ id: "BALANCE_INVERSION_ACUM", label: "Ajustes de Inversión (Acumulado)", formula: '=SUMIFS(\'Ajustes de Saldo\'!$G$2:$G,\'Ajustes de Saldo\'!$D$2:$D,"Inversión") - SUMIFS(\'Ajustes de Saldo\'!$G$2:$G,\'Ajustes de Saldo\'!$D$2:$D,"Inversión",\'Ajustes de Saldo\'!$E$2:$E,"<>",\'Ajustes de Saldo\'!$F$2:$F,"<>")', format: "currency" }),
    Object.freeze({ id: "BALANCE_FINANCIACION_ACUM", label: "Ajustes de Financiación (Acumulado)", formula: '=SUMIFS(\'Ajustes de Saldo\'!$G$2:$G,\'Ajustes de Saldo\'!$D$2:$D,"Financiación") - SUMIFS(\'Ajustes de Saldo\'!$G$2:$G,\'Ajustes de Saldo\'!$D$2:$D,"Financiación",\'Ajustes de Saldo\'!$E$2:$E,"<>",\'Ajustes de Saldo\'!$F$2:$F,"<>")', format: "currency" }),

    Object.freeze({ id: "FCO", label: "Flujo de Caja Operativo (FCO)", formula: "=FLUJO_CAJA + INGRESOS_FIJOS_MES_OPERATIVO - GASTOS_FIJOS_MES_OPERATIVO - NOMINAS_MES", format: "currency" }),
    Object.freeze({ id: "FCI", label: "Flujo de Caja de Inversión (FCI)", formula: "=INGRESOS_FIJOS_MES_INVERSION - GASTOS_FIJOS_MES_INVERSION + BALANCE_INVERSION_ACUM", format: "currency" }),
    Object.freeze({ id: "FCF", label: "Flujo de Caja de Financiación (FCF)", formula: "=INGRESOS_FIJOS_MES_FINANCIACION - GASTOS_FIJOS_MES_FINANCIACION + BALANCE_FINANCIACION_ACUM", format: "currency" }),
    Object.freeze({ id: "FCL", label: "Flujo de Caja Libre (FCL)", formula: "=FCO + FCI", format: "currency" }),

    // ==========================================================================
    // BLOQUE 7: PULSO DEL MES ACTUAL (Caja, Rentabilidad y Solvencia)
    // Métricas acotadas al mes en curso: caja por Fecha pago (H), devengo por Fecha documento (C).
    // ==========================================================================
    Object.freeze({ id: "COBROS_CLIENTES_MES", label: "Cobros de Clientes (Mes Actual)", formula: '=SUMIFS(Ventas!G2:G, Ventas!J2:J, "SÍ", Ventas!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!H2:H, "<="&EOMONTH(TODAY(),0)) + SUMIFS(Abonos!G2:G, Abonos!J2:J, "SÍ", Abonos!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!H2:H, "<="&EOMONTH(TODAY(),0))', format: "currency" }),
    Object.freeze({ id: "PAGOS_REALIZADOS_MES", label: "Pagos Realizados (Mes Actual)", formula: '=SUMIFS(Compras!G2:G, Compras!J2:J, "SÍ", Compras!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Compras!H2:H, "<="&EOMONTH(TODAY(),0)) + SUMIFS(Gastos!G2:G, Gastos!J2:J, "SÍ", Gastos!H2:H, ">="&(EOMONTH(TODAY(),-1)+1), Gastos!H2:H, "<="&EOMONTH(TODAY(),0))', format: "currency" }),
    Object.freeze({ id: "FLUJO_CAJA_MES", label: "Flujo de Caja (Mes Actual)", formula: "=COBROS_CLIENTES_MES - PAGOS_REALIZADOS_MES", format: "currency" }),
    Object.freeze({ id: "VENTAS_NETAS_MES", label: "Ventas Netas (Mes Actual)", formula: '=SUMIFS(Ventas!E2:E, Ventas!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Ventas!C2:C, "<="&EOMONTH(TODAY(),0)) + SUMIFS(Abonos!E2:E, Abonos!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Abonos!C2:C, "<="&EOMONTH(TODAY(),0))', format: "currency" }),
    Object.freeze({ id: "RESULTADO_OPERATIVO_MES", label: "Resultado Operativo (Mes Actual)", formula: '=VENTAS_NETAS_MES - SUMIFS(Compras!E2:E, Compras!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Compras!C2:C, "<="&EOMONTH(TODAY(),0)) - SUMIFS(Gastos!E2:E, Gastos!C2:C, ">="&(EOMONTH(TODAY(),-1)+1), Gastos!C2:C, "<="&EOMONTH(TODAY(),0))', format: "currency" }),
    Object.freeze({ id: "MARGEN_OPERATIVO_MES", label: "Margen Operativo (Mes Actual)", formula: "=IFERROR(RESULTADO_OPERATIVO_MES / VENTAS_NETAS_MES, 0)", format: "percentage" }),
    Object.freeze({ id: "CONVERSION_CAJA_MES", label: "Conversión de Beneficio a Caja (Mes)", formula: "=IFERROR(FLUJO_CAJA_MES / RESULTADO_OPERATIVO_MES, 0)", format: "percentage" }),
    Object.freeze({ id: "PUNTO_MUERTO_VENTAS", label: "Punto Muerto (Ventas Mínimas Mensuales)", formula: "=IFERROR((GASTOS_FIJOS_MES_OPERATIVO + NOMINAS_MES) / MARGEN_OPERATIVO_MES, 0)", format: "currency" }),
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