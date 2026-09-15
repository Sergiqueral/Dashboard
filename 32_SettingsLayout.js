/**
 * 32_SettingsLayout.js
 * Nivel: Configuración (UI / Presentación / Dominio)
 * Responsabilidad: Catálogo declarativo e inmutable de la hoja Ajustes.
 * Contiene los parámetros escalares de configuración empresarial, fiscal, tesorería,
 * sincronización y apariencia del Dashboard.
 *
 * Patrón: Namespace (IIFE) inmutable con indexador por ID.
 */

const SettingsLayout = (function () {
  const LAYOUT_ARRAY = [
    // ==========================================================================
    // 1. DATOS DE LA EMPRESA
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "company_data",
      label: "DATOS DE LA EMPRESA",
    }),
    Object.freeze({
      type: "input",
      id: "company_name",
      label: "Razón Social / Nombre",
      defaultValue: "Brújula Digital S.L.",
      description: "Nombre legal que aparecerá en los informes y balances.",
    }),
    Object.freeze({
      type: "input",
      id: "company_nif",
      label: "NIF / CIF",
      defaultValue: "B00000000",
      description:
        "Identificador fiscal oficial ante la administración tributaria.",
    }),
    Object.freeze({
      type: "date",
      id: "company_creation_date",
      label: "Fecha de inicio de actividad",
      defaultValue: 44270,
      format: "date",
      description:
        "Fecha de constitución o en la que comenzaron las operaciones.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "fiscal_month_start",
      label: "Mes inicio año fiscal",
      defaultValue: "Enero",
      options: [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
      ],
      description: "Mes en el que comienza el ejercicio contable anual.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "company_type",
      label: "Tipo Empresa",
      defaultValue: "S.L.",
      options: ["S.L.", "S.A.", "Autónomo", "C.B.", "Cooperativa", "Otra"],
      description: "Forma jurídica de la entidad.",
    }),
    Object.freeze({
      type: "input",
      id: "finance_email",
      label: "Email Alertas Financieras",
      defaultValue: "administracion@brujuladigital.es",
      description:
        "Dirección de correo para notificaciones de tesorería y alertas críticas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "company_sector",
      label: "Sector de Actividad",
      defaultValue: "Servicios y Consultoría",
      options: [
        "Servicios y Consultoría",
        "Comercio / Retail",
        "Construcción y Reformas",
        "Industria y Fabricación",
        "Hostelería y Turismo",
        "Tecnología y Software",
        "Salud y Bienestar",
        "Transporte y Logística",
        "Otro",
      ],
      description:
        "Sector principal para contextualizar análisis y ratios de negocio.",
    }),

    // ==========================================================================
    // 2. CONFIGURACIÓN FISCAL Y AEAT
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "tax_and_targets",
      label: "CONFIGURACIÓN FISCAL Y AEAT",
    }),
    Object.freeze({
      type: "number",
      id: "tax_iva",
      label: "IVA Predeterminado",
      defaultValue: 0.21,
      format: "percentage",
      description:
        "Tipo impositivo general aplicado por defecto si la factura no especifica otro.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "tax_iva_regime",
      label: "Régimen de IVA",
      defaultValue: "General",
      options: ["General", "Simplificado", "Criterio de Caja", "Exento"],
      description:
        "Tratamiento fiscal aplicable a las operaciones de la empresa.",
    }),
    Object.freeze({
      type: "number",
      id: "tax_iva_prorata",
      label: "Prorrata de IVA deducible",
      defaultValue: 1.0,
      format: "percentage",
      description: "Porcentaje de deducción aplicable a las cuotas soportadas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "tax_iva_period",
      label: "Liquidación IVA",
      defaultValue: "Trimestral",
      options: ["Trimestral", "Mensual"],
      description:
        "Frecuencia de liquidación periódica ante la AEAT (Modelo 303).",
    }),
    Object.freeze({
      type: "number",
      id: "tax_irpf",
      label: "IRPF Predeterminado Facturas",
      defaultValue: 0.15,
      format: "percentage",
      description:
        "Porcentaje de retención IRPF aplicado en facturas profesionales.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "tax_irpf_period",
      label: "Liquidación IRPF",
      defaultValue: "Trimestral",
      options: ["Trimestral", "Mensual"],
      description:
        "Frecuencia de liquidación de retenciones de personal y profesionales (Modelo 111).",
    }),
    Object.freeze({
      type: "number",
      id: "tax_rent_withholding",
      label: "Retención Alquileres (Mod. 115)",
      defaultValue: 0.19,
      format: "percentage",
      description:
        "Porcentaje legal de retención para arrendamientos de inmuebles urbanos.",
    }),
    Object.freeze({
      type: "number",
      id: "tax_corporate",
      label: "Impuesto de Sociedades",
      defaultValue: 0.25,
      format: "percentage",
      description:
        "Tipo impositivo nominal para calcular la reserva estimada sobre beneficios.",
    }),
    Object.freeze({
      type: "number",
      id: "alert_iva_threshold",
      label: "Alerta de reserva de IVA",
      defaultValue: 5000,
      format: "currency",
      description:
        "Genera aviso preventivo si el saldo fiscal neto a pagar supera este importe.",
    }),

    // ==========================================================================
    // 3. TESORERÍA Y CONTROL DE RIESGOS
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "cash_forecast",
      label: "TESORERÍA Y CONTROL DE RIESGOS",
    }),
    Object.freeze({
      type: "date",
      id: "cash_opening_date",
      label: "Fecha del saldo inicial",
      defaultValue: "",
      format: "date",
      description:
        "Primer día del mes al que corresponden los saldos iniciales de Bancos (ancla teórica).",
    }),
    Object.freeze({
      type: "date",
      id: "cash_current_balance_date",
      label: "Fecha del saldo actual",
      defaultValue: "",
      format: "date",
      description:
        "Fecha de corte de los saldos bancarios conciliados manualmente.",
    }),
    Object.freeze({
      type: "number",
      id: "min_cash",
      label: "Colchón de liquidez ideal",
      defaultValue: 12000,
      format: "currency",
      description:
        "Saldo bancario objetivo para operar con normalidad y estabilidad.",
    }),
    Object.freeze({
      type: "number",
      id: "min_cash_protected",
      label: "Límite de caja intocable",
      defaultValue: 2000,
      format: "currency",
      description:
        "Saldo de supervivencia que activa semáforo rojo en caso de perforación.",
    }),
    Object.freeze({
      type: "number",
      id: "security_reserve_months",
      label: "Cobertura de seguridad (meses)",
      defaultValue: 3,
      description:
        "Meses de costes fijos operativos cubiertos con la tesorería disponible.",
    }),
    Object.freeze({
      type: "number",
      id: "available_credit",
      label: "Crédito disponible",
      defaultValue: 0,
      format: "currency",
      description:
        "Importe total en pólizas de crédito y líneas bancarias no dispuesto.",
    }),
    Object.freeze({
      type: "number",
      id: "payroll_day",
      label: "Día habitual de nóminas",
      defaultValue: 28,
      description:
        "Día mensual programado para la transferencia bancaria de salarios.",
    }),
    Object.freeze({
      type: "number",
      id: "target_dso_days",
      label: "Plazo medio cobro objetivo (DSO)",
      defaultValue: 30,
      description:
        "Días máximos objetivo para cobrar facturas comerciales a clientes.",
    }),
    Object.freeze({
      type: "number",
      id: "overdue_alert_threshold",
      label: "Umbral moroso crítico",
      defaultValue: 1000,
      format: "currency",
      description:
        "Importe de deuda vencida para calificar a un cliente en alerta roja.",
    }),

    // ==========================================================================
    // 4. PREVISIÓN Y OBJETIVOS DE NEGOCIO
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "business_targets",
      label: "PREVISIÓN Y OBJETIVOS DE NEGOCIO",
    }),
    Object.freeze({
      type: "number",
      id: "margin_target",
      label: "Margen de Ganancia Objetivo",
      defaultValue: 0.1,
      format: "percentage",
      description:
        "Margen operativo mínimo deseado sobre las ventas netas (EBITDA / Ventas).",
    }),
    Object.freeze({
      type: "number",
      id: "forecast_horizon",
      label: "Horizonte de previsión (días)",
      defaultValue: 90,
      description:
        "Número de días proyectados hacia el futuro en el flujo de caja diario.",
    }),
    Object.freeze({
      type: "number",
      id: "target_sales_growth",
      label: "Crecimiento ventas objetivo",
      defaultValue: 0.05,
      format: "percentage",
      description:
        "Tasa interanual esperada de incremento en facturación neta.",
    }),

    // ==========================================================================
    // 5. REMANENTES Y ARRASTRES FISCALES
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "tax_carryovers",
      label: "REMANENTES Y ARRASTRES FISCALES",
    }),
    Object.freeze({
      type: "number",
      id: "pending_iva",
      label: "IVA pendiente de compensar",
      defaultValue: 0,
      format: "currency",
      description:
        "Cuotas a favor de la empresa acumuladas de declaraciones trimestrales previas.",
    }),
    Object.freeze({
      type: "number",
      id: "pending_corporate_tax_base",
      label: "Bases imponibles negativas",
      defaultValue: 0,
      format: "currency",
      description:
        "Pérdidas de ejercicios fiscales anteriores deducibles de beneficios futuros.",
    }),
    Object.freeze({
      type: "number",
      id: "pending_tax_deductions",
      label: "Deducciones pendientes",
      defaultValue: 0,
      format: "currency",
      description:
        "Deducciones fiscales e incentivos tributarios a favor pendientes de aplicar.",
    }),

    // ==========================================================================
    // 6. SINCRONIZACIÓN Y RENDIMIENTO
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "sync_settings",
      label: "SINCRONIZACIÓN Y RENDIMIENTO",
    }),
    Object.freeze({
      type: "number",
      id: "sync_history_months",
      label: "Histórico a descargar (meses)",
      defaultValue: 24,
      description:
        "Límite retrospectivo para la sincronización de facturas y cobros/pagos.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "auto_sync_schedule",
      label: "Sincronización automática",
      defaultValue: "Diaria (madrugada)",
      options: [
        "Desactivada",
        "Diaria (madrugada)",
        "Cada 12 horas",
        "Cada 6 horas",
      ],
      description:
        "Frecuencia programada para el disparador de sincronización en segundo plano.",
    }),
    Object.freeze({
      type: "number",
      id: "sync_batch_size",
      label: "Tamaño de lote (registros)",
      defaultValue: 100,
      description:
        "Documentos procesados por llamada HTTP para controlar el uso de memoria RAM.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "log_level",
      label: "Nivel de auditoría y logs",
      defaultValue: "Estándar",
      options: ["Estándar", "Detallado", "Depuración (Debug)"],
      description:
        "Nivel de profundidad de registros guardados en la hoja técnica de Logs.",
    }),

    // ==========================================================================
    // 7. APARIENCIA DEL DASHBOARD
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "dashboard_appearance",
      label: "APARIENCIA DEL DASHBOARD",
    }),
    Object.freeze({
      type: "number",
      id: "dashboard_columns",
      label: "Columnas del Dashboard",
      defaultValue: 26,
      description:
        "Ancho total del lienzo en columnas (estándar 26 = 24 útiles cols B..Y + márgenes A y Z).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "currency_symbol",
      label: "Moneda principal",
      defaultValue: "EUR (€)",
      options: ["EUR (€)", "USD ($)", "GBP (£)", "MXN ($)"],
      description: "Moneda principal para el formateo de cifras en el panel.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "show_widget_notes",
      label: "Mostrar notas en widgets",
      defaultValue: "SÍ",
      options: ["SÍ", "NO"],
      description:
        "Muestra u oculta las explicaciones contables situadas en el pie de las tarjetas.",
    }),

    // ==========================================================================
    // 8. VISIBILIDAD Y ACTIVACIÓN DE WIDGETS
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "dashboard_widgets_visibility",
      label: "VISIBILIDAD Y ACTIVACIÓN DE WIDGETS",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_last_sync",
      label: "[Cabecera] Barra de Sincronización",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la última fecha y hora de sincronización del sistema.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_descuadre_tesoreria",
      label: "[Liquidez] Descuadre de Tesorería",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la diferencia entre el saldo bancario real y el saldo teórico calculado.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_proyeccion_tesoreria",
      label: "[Liquidez] Proyección de Tesorería",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra la evolución estimada del saldo bancario.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_posicion_comercial",
      label: "[Liquidez] Posición Comercial Neta",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la diferencia entre el saldo de clientes y de proveedores.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_posicion_neta_global",
      label: "[Liquidez] Posición Líquida Global",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el saldo neto definitivo tras liquidar todas las operaciones pendientes e impuestos.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_saldo_bancario",
      label: "[Liquidez] Saldo Bancario (Real)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra el saldo disponible consolidado en bancos.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_flujo_caja",
      label: "[Liquidez] Saldo Banco (Calculado)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el saldo teórico acumulado según registros de cobros y pagos.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_caja_disponible",
      label: "[Liquidez] Caja Disponible Real",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la caja disponible tras descontar reservas fiscales del saldo real.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_caja_teorica_disponible",
      label: "[Liquidez] Caja Teórica Disponible",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el efectivo libre teórico tras descontar reservas fiscales del saldo calculado.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_runway_meses",
      label: "[Liquidez] Meses de Runway",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el tiempo estimado de supervivencia sin nuevos ingresos.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_cobertura_deudas",
      label: "[Liquidez] Cobertura de Deudas",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la ratio de liquidez frente a compromisos a corto plazo.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_impuestos_pendientes",
      label: "[Liquidez] Reserva Fiscal Estimada",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra el pasivo fiscal devengado y no liquidado.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_deudas_clientes",
      label: "[Liquidez] Deudas Clientes",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el saldo total acumulado pendiente de cobro de clientes.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_deudas_proveedores",
      label: "[Liquidez] Deudas Proveedores",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el saldo total acumulado pendiente de pago a proveedores.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ventas_netas",
      label: "[Pulso Mes] Ventas Netas del Mes",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra los ingresos operativos facturados este mes.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_resultado_operativo",
      label: "[Pulso Mes] Resultado Operativo (EBITDA)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra el margen generado por la actividad principal.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_margen_operativo",
      label: "[Pulso Mes] Margen Operativo (%)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el porcentaje de beneficio operativo respecto a ventas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_flujo_caja_mes",
      label: "[Pulso Mes] Flujo de Caja del Mes",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la variación neta del dinero en cuenta durante el mes.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_conversion_caja_mes",
      label: "[Pulso Mes] Conversión a Caja (%)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra qué porcentaje del beneficio se ha cobrado realmente.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_list_morosos",
      label: "[Operaciones] Top 5 Clientes Morosos",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra la lista de cobros vencidos y no cobrados.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_list_proximos_pagos",
      label: "[Operaciones] Top 5 Próximos Pagos",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra la lista de pagos pendientes agrupados por fecha.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_forecast_cobros",
      label: "[Operaciones] Previsión Próximos Cobros",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra los próximos vencimientos positivos pendientes de cobro.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_metrics_calendario_fiscal",
      label: "[Operaciones] Calendario Fiscal AEAT & Reservas",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el estado de la reserva fiscal y próximos impuestos a liquidar.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_metrics_desglose_pagos",
      label: "[Costes/Flujos] Desglose de Pagos por Naturaleza",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Muestra un análisis categorizado de las salidas de caja.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_metrics_flujos_actividad",
      label: "[Costes/Flujos] Flujos por Actividad y Circulante",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra cómo el circulante (cobros/pagos) afecta al efectivo.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_matrix_cashflow",
      label: "[Tesorería] Plan de Tesorería Anual (Cashflow)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la matriz anual completa de previsión de tesorería.",
    }),
  ];

  /**
   * Busca la definición de un parámetro por su ID.
   * @param {string} id - Identificador del ajuste.
   * @return {Object|undefined} La definición del ajuste o undefined.
   */
  LAYOUT_ARRAY.getById = function (id) {
    return this.find((setting) => setting.id === id);
  };

  // Congelamos el Array contenedor general para evitar que se añadan o quiten elementos
  return Object.freeze(LAYOUT_ARRAY);
})();
