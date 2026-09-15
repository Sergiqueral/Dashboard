/**
 * ============================================================================
 * 51_DashboardLayout.js
 * Nivel: Presentación (Configuración de Layout y Widgets)
 * Responsabilidad: Catálogo de Widgets y Motor de Reflujo (Flow Engine).
 * Patrón: Namespace (IIFE) para aislar las constantes y lógica del ámbito global.
 * ============================================================================
 */

const DashboardLayout = (function () {
  // 1. ENUMS: Prevención de errores tipográficos en los contratos.
  const WIDGET_TYPES = Object.freeze({
    LAST_SYNC: "LAST_SYNC", // Última sincronización del dashboard
    SECTION_TITLE: "SECTION_TITLE", // Título de sección del dashboard
    KPI_CARD: "KPI_CARD", // Tarjeta de indicador clave de rendimiento (KPI)
    KPI_COMPARE: "KPI_COMPARE", // Tarjeta KPI comparativa: 2+ métricas componentes en pequeño y el resultado en grande
    DATA_LIST: "DATA_LIST", // Lista de datos en formato tabular
    PAYMENT_FORECAST: "PAYMENT_FORECAST", // Documentos pendientes agrupados por día de vencimiento (previsión de cargos o ingresos)
    METRIC_LIST: "METRIC_LIST", // Lista de métricas del Engine (etiqueta + valor por fila)
    MATRIX_GRID: "MATRIX_GRID", // Matriz de datos en formato de cuadrícula
  });

  // 2. CATÁLOGO VISUAL: Estructura del Dashboard.
  // El motor de reflujo agrupará las tarjetas basándose en su 'width' (máx 24).
  const DASHBOARD_WIDGETS = Object.freeze([
    // ==========================================================================
    // CABECERA DEL DASHBOARD
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.LAST_SYNC,
      id: "widget_last_sync",
      section: "CABECERA DEL DASHBOARD",
      height: 1,
      fixedRow: 1,
    }),

    // ==========================================================================
    // SECCIÓN 1: LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "LIQUIDEZ",
      title: "LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)",
      height: 1,
    }),

    // Control de desviación: Saldo Real vs Saldo Teórico (Descuadre tesorería) (12x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_descuadre_tesoreria",
      section: "LIQUIDEZ",
      metricId: "DESCUADRE_TESORERIA",
      width: 7,
      height: 5,
      thresholdValue: 0,
      dangerThresholdValue: 0,
      breakBefore: true,
      title: "DESCUADRE DE TESORERÍA",
      components: [
        { metricId: "SALDO_BANCARIO", label: "Saldo Real (Bancos)" },
        { metricId: "FLUJO_CAJA", label: "Saldo Teórico (Cálculo)" },
      ],
      note: "Desviación entre el saldo bancario real y el saldo teórico según la operativa de cobros y pagos acumulados.",
    }),

    // Posición Comercial Neta: Cobros Pendientes vs Pagos Pendientes (11x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_posicion_comercial",
      section: "LIQUIDEZ",
      metricId: "POSICION_NETA",
      width: 6,
      height: 5,
      thresholdValue: 0,
      title: "POSICIÓN COMERCIAL NETA",
      components: [
        { metricId: "PENDIENTE_COBRO", label: "Cobros Pendientes" },
        { metricId: "PENDIENTE_PAGO", label: "Pagos Pendientes" },
      ],
      note: "Balance de circulante comercial. Mide si la empresa financia a clientes o se financia de proveedores.",
    }),

    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_runway_meses",
      section: "LIQUIDEZ",
      metricId: "RUNWAY_MESES",
      width: 4,
      height: 3,
      dangerThresholdValue: 1,
      thresholdKey: "security_reserve_months",
      title: "RUNWAY (MESES)",
      note: "Efectivo Libre / Costes Fijos Mensuales. Meses que sobrevive la empresa con ventas a cero. Ideal > 3 meses.",
    }),

    // 2. Control de previsión: Saldo Teórico vs Saldo Previsto (Proyección tesorería).
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_proyeccion_tesoreria",
      section: "LIQUIDEZ",
      metricId: "POSICION_NETA2",
      width: 6,
      height: 5,
      thresholdValue: 0,
      title: "PROYECCIÓN DE TESORERÍA",
      components: [
        { metricId: "SALDO_BANCARIO", label: "Saldo Real (Bancos)" },
        { metricId: "POSICION_NETA", label: "Posición comercial neta" },
      ],
      note: "Estimación de liquidez. Saldo teórico calculado tras liquidar la totalidad de cobros y pagos pendientes. Muestra la capacidad operativa a corto plazo de la empresa (excluye préstamos).",
    }),

    // 4. Control de solvencia total: Activo a favor vs Pasivo exigible (Posición Neta Global).
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_posicion_neta_global",
      section: "LIQUIDEZ",
      metricId: "POSICION_NETA_GLOBAL", // El saldo teórico neto después de pagar todo
      width: 7,
      height: 5,
      thresholdValue: 0,
      title: "POSICIÓN LÍQUIDA GLOBAL",
      components: [
        { metricId: "TOTAL_DISPONIBLE_COBROS", label: "Bancos + Cobros" },
        { metricId: "TOTAL_PAGOS_IMPUESTOS", label: "Pagos + Impuestos" },
      ],
      note: "Capacidad de liquidación. Diferencia entre el capital total a favor (saldo bancario más deudas de clientes) y la suma de todos los compromisos (pagos pendientes e impuestos). Indica el saldo neto definitivo con el que contaría la empresa tras saldar absolutamente todas sus operaciones a corto plazo.",
    }),

    // Control de supervivencia: Cuadrante cruzado (Solvencia LP vs Liquidez CP) (12x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_cuadrante_supervivencia",
      section: "LIQUIDEZ",
      metricId: "DIAGNOSTICO_SUPERVIVENCIA",
      width: 12,
      height: 5,
      title: "CUADRANTE DE SUPERVIVENCIA",
      components: [
        { metricId: "TEST_ACIDO", label: "Liquidez (Test Ácido)" },
        { metricId: "SOLVENCIA_GENERAL", label: "Solvencia General" },
      ],
      note: "Cruce de Solvencia (cimientos a largo plazo) y Liquidez (oxígeno a corto plazo). Identifica tu escenario: Escenario Ideal (Invertir), El Ilusionista (Cancelar deuda urgente), El Gigante Asfixiado (Oxígeno/Factoring urgente) o Zona de Quiebra (Concurso/Capital).",
    }),

    // Garantía y respaldo patrimonial: Total Activos vs Total Deudas (11x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_solvencia_general",
      section: "LIQUIDEZ",
      metricId: "SOLVENCIA_GENERAL",
      width: 11,
      height: 5,
      dangerThresholdValue: 1.0,
      thresholdValue: 1.5,
      title: "GARANTÍA DE SOLVENCIA GENERAL",
      components: [
        { metricId: "TOTAL_ACTIVOS", label: "Total Activos" },
        { metricId: "TOTAL_DEUDAS", label: "Total Deudas" },
      ],
      note: "La garantía de la empresa. Si liquidas la empresa entera (hasta las sillas), ¿puedes pagar todas las deudas? Ideal > 1,5. Menor a 1,0 indica quiebra técnica.",
    }),

    // Solvencia Estructural y Capacidad de Deuda (Radar del Banco): Cobertura DSCR (12x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_capacidad_deuda",
      section: "LIQUIDEZ",
      metricId: "DSCR",
      width: 12,
      height: 5,
      breakBefore: true,
      dangerThresholdValue: 1.0,
      thresholdValue: 1.25,
      title: "COBERTURA DEL SERVICIO DE LA DEUDA (DSCR)",
      components: [
        { metricId: "EBITDA_ANUAL", label: "EBITDA Anualizado" },
        { metricId: "CUOTA_ANUAL_DEUDA", label: "Cuotas Deuda Anual" },
      ],
      note: "EBITDA Anual / Cuotas anuales de préstamos (Capital + Intereses). Ratio bancario clave para conceder crédito. Debe ser mayor a 1,25 (margen de seguridad del 25%).",
    }),

    // Solvencia Estructural y Retorno: Apalancamiento Financiero vs Patrimonio Neto y ROE (11x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_apalancamiento_roe",
      section: "LIQUIDEZ",
      metricId: "ROE",
      width: 11,
      height: 5,
      dangerThresholdValue: 0.05,
      thresholdValue: 0.15,
      title: "APALANCAMIENTO FINANCIERO Y ROE",
      components: [
        { metricId: "RATIO_APALANCAMIENTO", label: "Apalancamiento (x)" },
        { metricId: "PATRIMONIO_NETO", label: "Fondos Propios" },
      ],
      note: "Apalancamiento: Deudas Financieras / Fondos Propios (Ideal <= 1). ROE: Beneficio Neto Anual / Fondos Propios (rentabilidad para el socio, ideal > 15%).",
    }),

    // ==========================================================================
    // BLOQUE 1: KPIS DE LIQUIDEZ (CORTO PLAZO · MIDIENDO EL OXÍGENO) - 5x(4x3) = 24 cols
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ratio_liquidez",
      section: "LIQUIDEZ",
      metricId: "RATIO_LIQUIDEZ",
      width: 4,
      height: 3,
      breakBefore: true,
      dangerThresholdValue: 1.0,
      thresholdValue: 1.5,
      title: "RATIO DE LIQUIDEZ",
      note: "Activo Corriente / Deudas Corto Plazo. Capacidad total de pago usando todo el circulante. Ideal entre 1,5 y 2,0. Menor a 1,0 indica suspensión de pagos.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_test_acido",
      section: "LIQUIDEZ",
      metricId: "TEST_ACIDO",
      width: 4,
      height: 3,
      dangerThresholdValue: 0.8,
      thresholdValue: 1.0,
      title: "TEST ÁCIDO",
      note: "(Disponible + Cobros) / Deudas Corto Plazo. Liquidez operativa real descontando el stock. Ideal cercano a 1.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ratio_tesoreria",
      section: "LIQUIDEZ",
      metricId: "RATIO_TESORERIA",
      width: 4,
      height: 3,
      dangerThresholdValue: 0.15,
      thresholdValue: 0.2,
      title: "RATIO DE TESORERÍA",
      note: "Efectivo en Banco / Deudas Corto Plazo. Capacidad de pago inmediato con caja. Ideal entre 0,2 y 0,3.",
    }),

    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_saldo_bancario",
      section: "LIQUIDEZ",
      metricId: "DISPONIBLE",
      width: 4,
      height: 3,
      dangerThresholdValue: 0,
      title: "DISPONIBLE (EFECTIVO)",
      note: "Dinero real en cuentas bancarias y caja (descontando descuadres). Base del disponible para pagos inmediatos.",
    }),

    // ==========================================================================
    // BLOQUE 2: KPIS DE SOLVENCIA Y RADAR DEL BANCO (MEDIO/LARGO PLAZO) - 5x(4x3) = 24 cols
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_solvencia_general",
      section: "LIQUIDEZ",
      metricId: "SOLVENCIA_GENERAL",
      width: 4,
      height: 3,
      breakBefore: false,
      dangerThresholdValue: 1.0,
      thresholdValue: 1.5,
      title: "SOLVENCIA GENERAL",
      note: "Total Activos / Total Deudas. Garantía patrimonial completa. Ideal > 1,5. Menor a 1,0 indica quiebra técnica.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_dscr",
      section: "LIQUIDEZ",
      metricId: "DSCR",
      width: 4,
      height: 3,
      dangerThresholdValue: 1.0,
      thresholdValue: 1.25,
      title: "COBERTURA DEUDA",
      note: "EBITDA Anual / Cuotas de préstamos (Capital + Intereses). Ratio clave del banco para créditos (Ideal > 1,25).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ratio_apalancamiento",
      section: "LIQUIDEZ",
      metricId: "RATIO_APALANCAMIENTO",
      width: 4,
      height: 3,
      invertColorLogic: true,
      dangerThresholdValue: 1.5,
      thresholdValue: 1.0,
      title: "APALANCAMIENTO",
      note: "Total Deudas Financieras / Fondos Propios. Mide la proporción de riesgo bancario frente a los socios (Ideal <= 1).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_roe",
      section: "LIQUIDEZ",
      metricId: "ROE",
      width: 4,
      height: 3,
      dangerThresholdValue: 0.05,
      thresholdValue: 0.15,
      title: "ROE (RENTAB. SOCIO)",
      note: "Beneficio Neto Anual / Fondos Propios. Rendimiento generado por cada euro aportado por los socios (Ideal > 15%).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ratio_endeudamiento",
      section: "LIQUIDEZ",
      metricId: "RATIO_ENDEUDAMIENTO",
      width: 4,
      height: 3,
      invertColorLogic: true,
      dangerThresholdValue: 0.6,
      thresholdValue: 0.5,
      title: "ENDEUDAMIENTO",
      note: "Total Deudas / Total Activos. Porcentaje financiado por bancos y proveedores. Ideal < 50%. Mayor a 60% indica sobreendeudamiento.",
    }),

    // ==========================================================================
    // BLOQUE 3: MASAS PATRIMONIALES Y BALANCE BASE - 5x(4x3) = 24 cols
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_total_activos",
      section: "LIQUIDEZ",
      metricId: "TOTAL_ACTIVOS",
      width: 4,
      height: 3,
      breakBefore: false,
      title: "TOTAL ACTIVOS",
      note: "Valor de todo lo que posee la empresa: circulante (caja, cobros, existencias) más inmovilizado.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_total_deudas",
      section: "LIQUIDEZ",
      metricId: "TOTAL_DEUDAS",
      width: 4,
      height: 3,
      title: "TOTAL DEUDAS",
      note: "Suma total de obligaciones a pagar tanto a corto plazo (< 12m) como a largo plazo (> 12m).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_patrimonio_neto",
      section: "LIQUIDEZ",
      metricId: "PATRIMONIO_NETO",
      width: 4,
      height: 3,
      dangerThresholdValue: 0,
      title: "PATRIMONIO NETO",
      note: "Total Activos menos Total Deudas. Valor neto real de la empresa y de los socios tras liquidar todo.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_realizable",
      section: "LIQUIDEZ",
      metricId: "REALIZABLE",
      width: 4,
      height: 3,
      title: "REALIZABLE (COBROS)",
      note: "Facturas pendientes de cobrar a clientes a menos de 12 meses.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_activo_no_corriente",
      section: "LIQUIDEZ",
      metricId: "ACTIVO_NO_CORRIENTE",
      width: 4,
      height: 3,
      title: "INMOVILIZADO",
      note: "Valor neto de bienes permanentes: maquinaria, inmuebles, vehículos y equipos propios.",
    }),

    // ==========================================================================
    // BLOQUE 4: COMPONENTES OPERATIVOS DE BALANCE (STOCK Y DEUDAS)
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_existencias",
      section: "LIQUIDEZ",
      metricId: "EXISTENCIAS_STOCK",
      width: 4,
      height: 3,
      breakBefore: false,
      title: "EXISTENCIAS (STOCK)",
      note: "Valor de mercancía en el almacén (solo productos físicos; si es servicios, es 0 €).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_exigible_corto_plazo",
      section: "LIQUIDEZ",
      metricId: "DEUDAS_CORTO_PLAZO",
      width: 4,
      height: 3,
      title: "EXIGIBLE CORTO PLAZO",
      note: "Todo lo que debes pagar a menos de 12 meses: proveedores, nóminas, impuestos y préstamos a CP.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_exigible_largo_plazo",
      section: "LIQUIDEZ",
      metricId: "DEUDAS_LARGO_PLAZO",
      width: 4,
      height: 3,
      title: "EXIGIBLE LARGO PLAZO",
      note: "Deudas a más de 12 meses: préstamos bancarios a largo plazo, hipotecas y financiación ICO.",
    }),

    // ==========================================================================
    // SECCIÓN 2: PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      title: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      height: 1,
    }),

    // --------------------------------------------------------------------------
    // NIVEL 1: EL CONTRASTE HERO · DEVENGO VS CAJA (12 + 1 gap + 11 = 24 cols)
    // --------------------------------------------------------------------------
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_facturacion_vs_cobros",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "DIFERENCIA_FACTURACION_COBROS_MES",
      width: 10,
      height: 5,
      thresholdValue: 0,
      title: "FACTURACIÓN VS COBROS (DEVENGO VS CAJA)",
      components: [
        { metricId: "INCN_MES", label: "Facturación (Devengo)" },
        { metricId: "COBROS_TOTALES_MES", label: "Cobros en banco (Caja)" },
      ],
      note: "Ventas facturadas del mes vs dinero real ingresado en banco. Mide desfase temporal de cobro.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_gastos_vs_pagos",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "DIFERENCIA_GASTOS_PAGOS_MES",
      width: 11,
      height: 5,
      thresholdValue: 0,
      invertColorLogic: true,
      title: "GASTOS DEVENGADOS VS PAGOS (CAJA)",
      components: [
        { metricId: "TOTAL_GASTOS_DEVENGADOS_MES", label: "Gastos devengados" },
        { metricId: "PAGOS_TOTALES_MES", label: "Pagos banco (Caja)" },
      ],
      note: "Compras y servicios de este mes vs salidas reales de caja por banco.",
    }),

    // --------------------------------------------------------------------------
    // NIVEL 2: LAS COMPARATIVAS DE CONTEXTO · PRESUPUESTO Y YOY (12 + 1 gap + 11 = 24 cols)
    // --------------------------------------------------------------------------
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_presupuesto_ventas",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "DESVIACION_PRESUPUESTO_MES",
      width: 12,
      height: 5,
      breakBefore: false,
      thresholdValue: 0,
      title: "PRESUPUESTO VS REAL (DESVIACIÓN)",
      components: [
        { metricId: "PRESUPUESTO_VENTAS_MES", label: "Presupuesto mes" },
        { metricId: "INCN_MES", label: "Ventas reales" },
      ],
      note: "Plan de negocio mensual frente a facturación neta real. Mide si la empresa cumple sus objetivos.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_crecimiento_yoy",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "VARIACION_YOY_VENTAS",
      width: 11,
      height: 5,
      thresholdValue: 0.05,
      dangerThresholdValue: 0,
      title: "CRECIMIENTO INTERANUAL (YOY)",
      components: [
        { metricId: "INCN_MES_ANO_ANTERIOR", label: "Mismo mes año ant." },
        { metricId: "INCN_MES", label: "Mes actual" },
      ],
      note: "Evolución de ventas frente al mismo mes del año anterior. Elimina distorsiones por estacionalidad.",
    }),

    // --------------------------------------------------------------------------
    // NIVEL 3: EL KPI DEFINITIVO DE CIRCULANTE Y CALIDAD DEL BENEFICIO (12 + 1 gap + 11 = 24 cols)
    // --------------------------------------------------------------------------
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ebitda_mes",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "RESULTADO_OPERATIVO_MES",
      width: 4,
      height: 3,
      breakBefore: false,
      thresholdValue: 0,
      title: "EBITDA MENSUAL",
      note: "Beneficio operativo aislado exclusivamente de este mes (no acumulado YTD).",
    }),

    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_cce",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "CICLO_CONVERSION_EFECTIVO",
      width: 12,
      height: 5,
      breakBefore: false,
      invertColorLogic: true,
      thresholdValue: 30,
      dangerThresholdValue: 60,
      title: "CICLO DE CONVERSIÓN DE EFECTIVO (CCE)",
      components: [
        { metricId: "DIAS_COBRO_DSO", label: "(+) Días Cobro (DSO)" },
        { metricId: "DIAS_INVENTARIO_DIO", label: "(+) Días Stock (DIO)" },
        { metricId: "DIAS_PAGO_DPO", label: "(-) Días Pago (DPO)" },
      ],
      note: "El KPI definitivo de circulante: Días que tu tesorería está secuestrada en la operativa (DSO + DIO - DPO). Cuanto más bajo o negativo sea, menos dinero necesitas en el banco para sobrevivir.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_conversion_caja",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "CONVERSION_CAJA_MES",
      width: 11,
      height: 5,
      thresholdValue: 0.9,
      dangerThresholdValue: 0.5,
      title: "CALIDAD DEL BENEFICIO (CONVERSIÓN A CAJA)",
      components: [
        { metricId: "FLUJO_CAJA_MES", label: "Flujo de Caja Real" },
        { metricId: "RESULTADO_OPERATIVO_MES", label: "EBITDA Devengado" },
      ],
      note: "Flujo de Caja Real / EBITDA Devengado. Mide qué porcentaje del beneficio contable se traduce en dinero real ingresado en banco.",
    }),

    // --------------------------------------------------------------------------
    // NIVEL 4: KPIS DE RENTABILIDAD · CALIDAD DE LA VENTA (5x(4x3) = 24 cols)
    // --------------------------------------------------------------------------

    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_margen_bruto",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "MARGEN_BRUTO_MES",
      width: 4,
      height: 3,
      thresholdValue: 0.4,
      dangerThresholdValue: 0.2,
      title: "MARGEN BRUTO",
      note: "(Ventas - Costes Directos) / Ventas. Rentabilidad pura del producto/servicio antes de costes fijos.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_margen_neto",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "MARGEN_NETO_MES",
      width: 4,
      height: 3,
      thresholdValue: 0.1,
      dangerThresholdValue: 0.03,
      title: "MARGEN NETO",
      note: "Beneficio Neto / Ventas. Dinero real disponible tras amortizaciones, intereses e impuestos.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_punto_equilibrio",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "PUNTO_MUERTO_VENTAS",
      width: 4,
      height: 3,
      title: "PUNTO DE EQUILIBRIO",
      note: "Gastos Fijos / Margen Bruto (%). Facturación mínima necesaria para quedar a cero (Break-even).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_margen_operativo",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "MARGEN_OPERATIVO_MES",
      width: 4,
      height: 3,
      thresholdValue: 0.15,
      dangerThresholdValue: 0.05,
      title: "MARGEN OPERATIVO",
      note: "EBITDA / Ventas Netas del mes. Eficiencia de beneficio operativo por cada euro facturado.",
    }),

    // --------------------------------------------------------------------------
    // NIVEL 5: KPIS DE RENDIMIENTO Y CIRCULANTE (5x(4x3) = 24 cols)
    // --------------------------------------------------------------------------
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_cce",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "CICLO_CONVERSION_EFECTIVO",
      width: 4,
      height: 3,
      breakBefore: true,
      invertColorLogic: true,
      thresholdValue: 30,
      dangerThresholdValue: 60,
      title: "CCE (DÍAS CIRCULANTE)",
      note: "Días que la tesorería permanece atrapada en el ciclo operativo (DSO + DIO - DPO). Objetivo: lo más bajo posible.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_dias_cobro_dso",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "DIAS_COBRO_DSO",
      width: 4,
      height: 3,
      invertColorLogic: true,
      thresholdValue: 45,
      dangerThresholdValue: 60,
      title: "DÍAS DE COBRO (DSO)",
      note: "Days Sales Outstanding. Días medios en cobrar a clientes. Si sube, estás financiando y ahogando tu caja.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_dias_inventario_dio",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "DIAS_INVENTARIO_DIO",
      width: 4,
      height: 3,
      invertColorLogic: true,
      thresholdValue: 30,
      dangerThresholdValue: 60,
      title: "DÍAS INVENTARIO (DIO)",
      note: "Days Inventory Outstanding. Días promedio que el stock permanece en almacén antes de su venta. En servicios es 0.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_dias_pago_dpo",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "DIAS_PAGO_DPO",
      width: 4,
      height: 3,
      thresholdValue: 45,
      dangerThresholdValue: 30,
      title: "DÍAS DE PAGO (DPO)",
      note: "Days Payable Outstanding. Días medios en pagar a proveedores. Debe ser idealmente superior a días de cobro.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_rentabilidad_empleado",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "RENTABILIDAD_POR_EMPLEADO",
      width: 4,
      height: 3,
      thresholdValue: 1000,
      dangerThresholdValue: 0,
      title: "BENEFICIO / EMPLEADO",
      note: "EBITDA mensual / Nº Trabajadores. Evalúa si contratar más personal genera mayor beneficio proporcional.",
    }),

    // --------------------------------------------------------------------------
    // NIVEL 6: KPIS COMPLEMENTARIOS DE CALIDAD Y MOMENTUM
    // --------------------------------------------------------------------------
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_conversion_caja_mes",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "CONVERSION_CAJA_MES",
      width: 4,
      height: 3,
      breakBefore: false,
      thresholdValue: 0.9,
      dangerThresholdValue: 0.5,
      title: "CONVERSIÓN A CAJA",
      note: "Flujo de Caja / EBITDA. Calidad del beneficio: porcentaje del resultado contable convertido en dinero real.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_crecimiento_mom",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "VARIACION_MOM_VENTAS",
      width: 4,
      height: 3,
      thresholdValue: 0,
      dangerThresholdValue: -0.05,
      title: "CRECIMIENTO MOM",
      note: "Month over Month. Variación de ventas respecto al mes inmediatamente anterior. Mide el momentum inmediato.",
    }),

    // ==========================================================================
    // SECCIÓN 3: CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      title: "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      height: 1,
    }),

    // NIVEL 1: RADAR DE HACIENDA HERO · PROVISIÓN REAL Y RATIO DE IVA (12 + 1 gap + 11 = 24 cols)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_hucha_fiscal",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "PROVISION_FISCAL_REAL_MES",
      width: 12,
      height: 5,
      title: "PROVISIÓN FISCAL REAL (HUCHA FISCAL)",
      components: [
        { metricId: "IVA_REPERCUTIDO_MES", label: "IVA Repercutido" },
        { metricId: "RETENCIONES_IRPF_MES", label: "Retenciones IRPF" },
        { metricId: "PROVISION_SOCIEDADES_MES", label: "Imp. Sociedades" },
      ],
      note: "Hucha fiscal mensual. Dinero que debes apartar en otra cuenta o bloquear mentalmente para no gastártelo antes del cierre trimestral (IVA + IRPF + Sociedades).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_fondo_impuestos_apartado",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "FONDO_IMPUESTOS_APARTADO",
      width: 4,
      height: 3,
      title: "FONDO RESERVA APARTADO",
      note: "Saldo disponible en cuentas bancarias clasificadas con uso 'Impuestos' o 'Reserva'.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_ratio_iva",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "RATIO_IVA_SOPORTADO_REPERCUTIDO",
      width: 11,
      height: 5,
      invertColorLogic: true,
      thresholdValue: 0.8,
      dangerThresholdValue: 1.0,
      title: "RATIO DE IVA (SOPORTADO VS REPERCUTIDO)",
      components: [
        { metricId: "IVA_SOPORTADO_MES", label: "IVA Soportado (Compras)" },
        { metricId: "IVA_REPERCUTIDO_MES", label: "IVA Repercutido (Ventas)" },
      ],
      note: "IVA de compras / IVA de ventas. Si supera el 100%, la empresa soporta más IVA del que repercute y está financiando a Hacienda con su propia caja.",
    }),

    // NIVEL 2: KPIS DE CONTROL FISCAL PREVENTIVO (5x(4x3) = 24 cols)
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_provision_fiscal_real",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "PROVISION_FISCAL_REAL_MES",
      width: 4,
      height: 3,
      breakBefore: true,
      title: "HUCHA FISCAL REAL",
      note: "Suma de IVA Repercutido + Retenciones IRPF + Provisión IS mensual. Dinero real que NO es tuyo.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_tasa_impositiva_efectiva",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "TASA_IMPOSITIVA_EFECTIVA",
      width: 4,
      height: 3,
      invertColorLogic: true,
      thresholdValue: 0.25,
      dangerThresholdValue: 0.3,
      title: "TASA IMPOSITIVA EFECTIVA",
      note: "Impuestos Totales / Beneficio Bruto. Evalúa el tipo real impositivo soportado tras deducciones fiscales.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ratio_iva",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "RATIO_IVA_SOPORTADO_REPERCUTIDO",
      width: 4,
      height: 3,
      invertColorLogic: true,
      thresholdValue: 0.8,
      dangerThresholdValue: 1.0,
      title: "RATIO IVA COMPRAS/VTAS",
      note: "IVA Soportado / Repercutido. > 100% indica que tu caja financia a Hacienda.",
    }),

    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_blindaje_fiscal",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      metricId: "COBERTURA_RESERVA_FISCAL",
      width: 4,
      height: 3,
      thresholdValue: 1.0,
      dangerThresholdValue: 0.5,
      title: "BLINDAJE FISCAL (%)",
      note: "Porcentaje del pasivo fiscal (IVA + IRPF + IS) apartado en cuentas de reserva. Ideal: 100%.",
    }),

    // NIVEL 3: ACCIÓN INMEDIATA Y PREVISIÓN
    // Fila A: Top Morosos (11 cols) + Top Próximos Pagos (11 cols) -> 11 + 1 gap + 11 = 23 cols
    Object.freeze({
      type: WIDGET_TYPES.DATA_LIST,
      id: "widget_list_morosos",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      title: "Top 5 Clientes Morosos",
      sourceSheetKey: "sales",
      mode: "overdue",
      width: 11,
      height: 7,
      breakBefore: true,
      columns: [2, 3, 3, 3],
      rightDivider: true,
    }),
    Object.freeze({
      type: WIDGET_TYPES.DATA_LIST,
      id: "widget_list_proximos_pagos",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      title: "Top 5 Próximos Pagos",
      sourceSheetKey: "purchases",
      mode: "upcoming",
      width: 11,
      height: 7,
      columns: [2, 3, 3, 3],
    }),

    // Fila B: Previsión Próximos Cobros (11 cols) + Calendario Fiscal AEAT & Reservas (11 cols)
    Object.freeze({
      type: WIDGET_TYPES.PAYMENT_FORECAST,
      id: "widget_forecast_cobros",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      title: "Previsión de Cobros · Próximos 5 Ingresos",
      sourceSheetKeys: ["sales", "refunds"],
      width: 11,
      height: 7,
      breakBefore: true,
      columns: [3, 2, 3, 3],
      headers: ["Vencimiento", "Recibos", "Clientes", "Importe del Día"],
      columnTypes: ["date", "number", null, "currency"],
      rightDivider: true,
    }),

    // Fila B: Previsión Próximos Cobros (11 cols) + Calendario Fiscal AEAT & Reservas (11 cols)
    Object.freeze({
      type: WIDGET_TYPES.PAYMENT_FORECAST,
      id: "widget_forecast_pagos",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      title: "Previsión de Pagos · Próximos 5 Pagos",
      sourceSheetKeys: ["purchases", "refunds"],
      width: 11,
      height: 7,
      breakBefore: true,
      columns: [3, 2, 3, 3],
      headers: ["Vencimiento", "Recibos", "Proveedores", "Importe del Día"],
      columnTypes: ["date", "number", null, "currency"],
      rightDivider: true,
    }),

    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      id: "widget_metrics_calendario_fiscal",
      section:
        "CONTROL FISCAL PREVENTIVO (RADAR DE HACIENDA) Y ACCIÓN INMEDIATA",
      title: "CALENDARIO FISCAL AEAT & RESERVAS",
      width: 11,
      height: 8,
      labelColumns: 7,
      rows: [
        {
          metricId: "DIAS_HASTA_CIERRE_TRIMESTRE",
          label: "Días hasta liquidación trimestral",
          note: "Días restantes para el próximo plazo legal ante la AEAT (20 abr, 20 jul, 20 oct, 30 ene).",
        },
        {
          metricId: "IVA_NETO",
          label: "Modelo 303 · IVA Neto Estimado",
          note: "IVA repercutido menos soportado corregido por prorrata de deducción.",
        },
        {
          metricId: "RETENCIONES_IRPF_TRIMESTRE",
          label: "Modelos 111 / 115 · Retenciones IRPF",
          note: "Retenciones practicadas de nóminas, profesionales y alquileres.",
        },
        {
          metricId: "PROVISION_SOCIEDADES",
          label: "Modelos 202 / 200 · Impuesto Sociedades",
          note: "Provisión acumulada de liquidación societaria / IRPF.",
        },
        {
          metricId: "IMPUESTOS_PENDIENTES",
          label: "Pasivo fiscal total acumulado",
          note: "Total de impuestos a transferir a la AEAT al cierre del trimestre.",
        },
        {
          metricId: "FONDO_IMPUESTOS_APARTADO",
          label: "Fondo fiscal en cuentas de reserva",
          note: "Saldo bancario disponible en cuentas clasificadas como Impuestos o Reserva.",
        },
        {
          metricId: "COBERTURA_RESERVA_FISCAL",
          label: "Blindaje de reserva fiscal",
          note: "Porcentaje de los impuestos trimestrales que ya están apartados en cuentas seguras (Objetivo: 100%).",
        },
      ],
    }),

    // ==========================================================================
    // SECCIÓN 4: DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      title: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      height: 1,
    }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      id: "widget_metrics_desglose_pagos",
      section: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      title: "DESGLOSE DE PAGOS EN EFECTIVO POR NATURALEZA",
      width: 11,
      height: 7,
      labelColumns: 7,
      rightDivider: true,
      rows: [
        {
          metricId: "COSTE_DIRECTO_SALIDAS_MES",
          label: "( – ) Costes Directos / COGS (Mes)",
          note: "Compras y consumibles directamente asociados a la venta o servicio.",
        },
        {
          metricId: "GASTOS_FUNCIONAMIENTO_SALIDAS_MES",
          label: "( – ) Gastos de Funcionamiento / OPEX (Mes)",
          note: "Alquiler, seguros, gestoría, suscripciones tecnológicas, suministros y servicios exteriores.",
        },
        {
          metricId: "NOMINAS_MES",
          label: "( – ) Coste de Personal y Seguridad Social",
          note: "Nóminas brutas más cuota empresarial de Seguridad Social del equipo activo.",
        },
        {
          metricId: "GASTOS_ADICIONALES_SALIDAS_MES",
          label: "( – ) Gastos Adicionales (Financiación e Impuestos)",
          note: "Costes financieros de préstamos y prorrata mensual de la reserva fiscal.",
        },
        {
          metricId: "PAGOS_TOTALES_MES",
          label: "TOTAL PAGOS EN EFECTIVO (Mes)",
          note: "Suma consolidada de salidas de tesorería del mes.",
        },
        {
          metricId: "FLUJO_CAJA_MES",
          label: "CAMBIO NETO DE EFECTIVO (Mes)",
          note: "Recibos en efectivo menos pagos en efectivo del mes (Criterio de caja puro).",
        },
      ],
    }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      id: "widget_metrics_flujos_actividad",
      section: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      title: "FLUJOS POR ACTIVIDAD Y CIRCULANTE",
      width: 11,
      height: 7,
      labelColumns: 7,
      rows: [
        {
          metricId: "FCO",
          label: "Flujo de Caja Operativo (FCO)",
          note: "Efectivo generado por la actividad económica principal.",
        },
        {
          metricId: "FCI",
          label: "Flujo de Caja de Inversión (FCI)",
          note: "Movimientos derivados de adquisición o venta de activos e inversiones.",
        },
        {
          metricId: "FCF",
          label: "Flujo de Caja Financiero (FCF)",
          note: "Entradas y salidas por préstamos, pólizas o aportaciones/retiros de socios.",
        },
        {
          metricId: "FCL",
          label: "Flujo de Caja Libre (FCL)",
          note: "FCO + FCI: Caja disponible libremente para amortizar deuda o distribuir a socios.",
        },
        {
          metricId: "COBERTURA_ESTRUCTURA",
          label: "Cobertura de Coste Fijo con Recurrente",
          note: "Porcentaje de los costes fijos cubiertos por contratos o ingresos recurrentes.",
        },
        {
          metricId: "RATIO_MOROSIDAD",
          label: "Ratio de Morosidad de Clientes",
          note: "Porcentaje del total pendiente de cobro que ya ha superado la fecha de vencimiento.",
        },
      ],
    }),

    // ==========================================================================
    // SECCIÓN 5: PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)",
      title: "PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)",
      height: 1,
    }),
    Object.freeze({
      type: WIDGET_TYPES.MATRIX_GRID,
      id: "widget_matrix_cashflow",
      section: "PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)",
      title:
        "PLAN DE TESORERÍA ANUAL · Real hasta hoy · Previsión a 12 meses vista",
      height: 6,
      labelWidth: 4,
      totalWidth: 2,
      timeAxis: { months: 12 },
      rows: [
        {
          label: "(+) Recibos de efectivo (Cobros)",
          sourceId: "MATRIX_COBROS",
        },
        { label: "(-) Pagos de efectivo (Salidas)", sourceId: "MATRIX_PAGOS" },
        {
          label: "(+) Posición inicial de efectivo",
          sourceId: "MATRIX_SALDO_ANTERIOR",
          totalMode: "first",
          divider: true,
        },
        {
          label: "(=) Posición de efectivo al final del mes",
          sourceId: "MATRIX_SALDO",
          totalMode: "last",
          isSum: true,
        },
      ],
    }),
  ]);

  // 2B. REGLAS ESTRUCTURALES POR TIPO
  // Los divisores de sección y los widgets de ancho completo siempre comienzan en la
  // columna inicial (rompen la fila en curso) y se estiran al ancho útil del lienzo.
  // Cada widget puede sobreescribirlas declarando sus propios breakBefore/stretch.
  const TYPE_LAYOUT_RULES = Object.freeze({
    [WIDGET_TYPES.SECTION_TITLE]: Object.freeze({
      breakBefore: true,
      stretch: true,
    }),
    [WIDGET_TYPES.LAST_SYNC]: Object.freeze({ stretch: true }),
    [WIDGET_TYPES.MATRIX_GRID]: Object.freeze({
      breakBefore: true,
      stretch: true,
    }),
  });

  // 3. CONFIGURACIÓN DEL MOTOR DE REFLUJO
  const DEFAULT_LAYOUT_CONFIG = Object.freeze({
    startRow: 2, // Empezamos en la fila 2 (margen superior visual)
    startCol: 2, // Empezamos en la Columna B (margen izquierdo)
    maxGridWidth: 24, // Ancho útil = columnas totales (26) menos los 2 márgenes laterales
    gapX: 1, // 1 celda de separación horizontal entre widgets de la misma fila
    gapY: 1, // 1 celda de separación vertical entre filas de widgets
  });

  /**
   * Construye la configuración del reflujo para un lienzo con el nº total de columnas indicado.
   * El ancho útil descuenta siempre las dos columnas de margen (izquierda y derecha).
   * @param {number} totalColumns - Columnas totales de la hoja Dashboard (se acota entre 16 y 40).
   * @return {Object} Configuración lista para calculateLayout.
   */
  function buildLayoutConfig(totalColumns) {
    const columns = Math.max(
      16,
      Math.min(40, Math.round(Number(totalColumns) || 26)),
    );
    return Object.freeze(
      Object.assign({}, DEFAULT_LAYOUT_CONFIG, { maxGridWidth: columns - 2 }),
    );
  }

  /**
   * Verifica la visibilidad de un widget leyendo su configuración de Ajustes (o valor por defecto).
   */
  function isWidgetVisible_(widget, settings) {
    if (typeof widget.condition === "function" && !widget.condition())
      return false;
    if (widget.id && settings && settings[widget.id] !== undefined) {
      const val = settings[widget.id];
      if (typeof val === "boolean") return val;
      const strVal = String(val).trim().toUpperCase();
      if (["OCULTO", "NO", "FALSE", "0"].includes(strVal)) return false;
      if (["VISIBLE", "SÍ", "SI", "TRUE", "1"].includes(strVal)) return true;
    }
    return true; // Por defecto visible
  }

  /**
   * Retorna los widgets activos, eliminando títulos de sección si todos sus widgets están ocultos.
   */
  function filterActiveWidgets_(widgets, settings) {
    const activeSections = new Set();
    widgets.forEach((widget) => {
      if (widget.type !== WIDGET_TYPES.SECTION_TITLE && widget.section) {
        if (isWidgetVisible_(widget, settings)) {
          activeSections.add(widget.section);
        }
      }
    });

    return widgets.filter((widget) => {
      if (widget.type === WIDGET_TYPES.SECTION_TITLE) {
        return activeSections.has(widget.sectionId);
      }
      return isWidgetVisible_(widget, settings);
    });
  }

  /**
   * Calcula las coordenadas absolutas (row, col) para cada widget activo.
   * Implementa un sistema de reflujo (retorno de carro) basado en las columnas maxGridWidth.
   * Recibe configuración externa y aplica salvaguardas mediante programación pura (reduce).
   *
   * @param {Array} widgets - Array de objetos widget definidos en el catálogo.
   * @param {Object} config - Parámetros de la cuadrícula.
   * @param {Object} settings - Mapa de valores de la hoja Ajustes (opcional).
   * @return {Array} Array de widgets con las propiedades 'row' y 'col' asignadas.
   */
  function calculateLayout(
    widgets,
    config = DEFAULT_LAYOUT_CONFIG,
    settings = {},
  ) {
    let currentRow = config.startRow;
    let currentCol = config.startCol;
    let currentRowHeight = 0;

    const activeWidgets = filterActiveWidgets_(widgets, settings);

    return activeWidgets.reduce((layout, widget) => {
      // 2. Reglas estructurales: las del tipo, con posible override declarado en el widget
      const rules = TYPE_LAYOUT_RULES[widget.type] || {};
      const breakBefore =
        widget.breakBefore !== undefined
          ? widget.breakBefore === true
          : rules.breakBefore === true;
      const stretch =
        widget.stretch !== undefined
          ? widget.stretch === true
          : rules.stretch === true;

      // 3. Salvaguardas dimensionales (evitan NaN si el catálogo está mal configurado)
      // Los widgets "stretch" ocupan todo el ancho útil; el resto se acota a ese ancho.
      const width = stretch
        ? config.maxGridWidth
        : Math.min(widget.width || 1, config.maxGridWidth);
      const height = widget.height || 1;
      const gapAfter =
        widget.gapAfter !== undefined ? widget.gapAfter : config.gapX;

      // Vía de excepción: Anclaje fijo absoluto
      if (widget.fixedRow) {
        layout.push(
          Object.assign({}, widget, {
            row: widget.fixedRow,
            col: config.startCol,
            width,
          }),
        );
        return layout;
      }

      // 4. Retorno de carro: por salto estructural (divisor de sección) o por falta de espacio
      const availableSpace = config.startCol + config.maxGridWidth - currentCol;
      if (
        (breakBefore && currentCol !== config.startCol) ||
        width > availableSpace
      ) {
        currentRow += currentRowHeight + config.gapY;
        currentCol = config.startCol;
        currentRowHeight = 0;
      }

      // 5. Clonar y asignar coordenadas absolutas
      layout.push(
        Object.assign({}, widget, { row: currentRow, col: currentCol, width }),
      );

      // 6. Actualizar el estado del cursor
      currentCol += width + gapAfter;
      if (height > currentRowHeight) {
        currentRowHeight = height;
      }

      return layout;
    }, []);
  }

  // Revelamos únicamente la API pública del Layout
  return Object.freeze({
    types: WIDGET_TYPES,
    widgets: DASHBOARD_WIDGETS,
    calculateLayout,
    buildLayoutConfig,
  });
})();
