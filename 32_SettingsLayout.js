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
  const DEF_COLS =
    (typeof CONFIG !== "undefined" &&
      CONFIG.defaults &&
      CONFIG.defaults.dashboardColumns) ||
    26;
  const DEF_CURRENCY =
    typeof CONFIG !== "undefined" && CONFIG.defaults
      ? `${CONFIG.defaults.currency} (${CONFIG.defaults.currencySymbol})`
      : "EUR (€)";
  const DEF_MIN_CASH =
    (typeof CONFIG !== "undefined" &&
      CONFIG.defaults &&
      CONFIG.defaults.minCashBuffer) ||
    12000;
  const DEF_MIN_CASH_PROTECTED =
    (typeof CONFIG !== "undefined" &&
      CONFIG.defaults &&
      CONFIG.defaults.minCashProtected) ||
    2000;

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
      defaultValue: DEF_MIN_CASH,
      format: "currency",
      description:
        "Saldo bancario objetivo para operar con normalidad y estabilidad.",
    }),
    Object.freeze({
      type: "number",
      id: "min_cash_protected",
      label: "Límite de caja intocable",
      defaultValue: DEF_MIN_CASH_PROTECTED,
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
    // 3.1. PATRIMONIO Y BALANCE (SOLVENCIA Y STOCK)
    // ==========================================================================
    Object.freeze({
      type: "header",
      id: "balance_sheet_settings",
      label: "PATRIMONIO Y BALANCE (SOLVENCIA Y STOCK)",
    }),
    Object.freeze({
      type: "number",
      id: "stock_valuation",
      label: "Valoración de existencias (Stock)",
      defaultValue: 0,
      format: "currency",
      description:
        "Valor contable del stock actual en almacén (deja en 0 € si vendes servicios).",
    }),
    Object.freeze({
      type: "number",
      id: "fixed_assets_value",
      label: "Activo no corriente (Inmovilizado)",
      defaultValue: 0,
      format: "currency",
      description:
        "Valor neto contable de maquinaria, inmuebles, vehículos y equipos propios.",
    }),
    Object.freeze({
      type: "number",
      id: "short_term_loans",
      label: "Préstamos bancarios a corto plazo (< 12m)",
      defaultValue: 0,
      format: "currency",
      description:
        "Cuotas de amortización bancaria a pagar en los próximos 12 meses.",
    }),
    Object.freeze({
      type: "number",
      id: "long_term_debt",
      label: "Deuda a largo plazo (> 12 meses)",
      defaultValue: 0,
      format: "currency",
      description:
        "Préstamos bancarios, préstamos ICO e hipotecas a más de 12 meses.",
    }),
    Object.freeze({
      type: "number",
      id: "annual_debt_service",
      label: "Cuotas anuales de préstamos (Capital + Intereses)",
      defaultValue: 0,
      format: "currency",
      description:
        "Suma anual exigible de letras bancarias para el cálculo del DSCR. Si se deja a 0, se calcula automáticamente sumando préstamos a corto plazo y cuotas de Gastos Fijos.",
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
      id: "monthly_sales_target",
      label: "Presupuesto de Ventas Mensual",
      defaultValue: 10000,
      format: "currency",
      description:
        "Facturación neta prevista o planificada para el mes en curso (base de la comparativa Presupuesto vs Real).",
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
      defaultValue: DEF_COLS,
      description:
        "Ancho total del lienzo en columnas (estándar 26 = 24 útiles cols B..Y + márgenes A y Z).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "currency_symbol",
      label: "Moneda principal",
      defaultValue: DEF_CURRENCY,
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
      id: "widget_compare_cuadrante_supervivencia",
      label: "[Supervivencia] Cuadrante de Supervivencia",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el diagnóstico cruzado entre solvencia a largo plazo y liquidez a corto plazo.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_solvencia_general",
      label: "[Solvencia] Garantía de Solvencia General",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la comparativa entre Activos Totales y Deudas Totales.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ratio_liquidez",
      label: "[Liquidez] Ratio de Liquidez",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Capacidad total para afrontar pagos a corto plazo con el activo circulante (Ideal 1,5 - 2).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_test_acido",
      label: "[Liquidez] Test Ácido",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Capacidad de pago inmediata sin contar con las existencias de almacén (Ideal ~1).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ratio_tesoreria",
      label: "[Liquidez] Ratio de Tesorería",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Capacidad de liquidar deudas a corto plazo únicamente con dinero en banco (Ideal 0,2 - 0,3).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_disponible_efectivo",
      label: "[Liquidez] Disponible (Efectivo)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Efectivo real disponible consolidado en cuentas bancarias.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_solvencia_general",
      label: "[Solvencia] Ratio de Solvencia General",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Garantía de la empresa: Total Activos entre Total Deudas (Ideal > 1,5).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ratio_endeudamiento",
      label: "[Solvencia] Ratio de Endeudamiento",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Proporción de la empresa financiada con deuda externa (Ideal < 50%).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_capacidad_deuda",
      label: "[Solvencia] Cobertura Servicio Deuda (DSCR)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la comparativa de cobertura bancaria: EBITDA Anualizado vs Cuotas de Préstamos (DSCR).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_apalancamiento_roe",
      label: "[Solvencia] Apalancamiento Financiero y ROE",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la estructura financiera entre Deuda Externa, Fondos Propios y Rentabilidad para el Socio (ROE).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_dscr",
      label: "[Solvencia] Cobertura de Deuda (DSCR)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "EBITDA Anual / Cuotas de préstamos (Capital + Intereses). Ratio clave del banco para conceder crédito (Ideal > 1,25).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ratio_apalancamiento",
      label: "[Solvencia] Ratio de Apalancamiento",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Total Deudas Financieras / Fondos Propios. Mide la proporción de riesgo bancario frente a los socios (Ideal <= 1).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_roe",
      label: "[Solvencia] Rentabilidad Financiera (ROE)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Beneficio Neto Anual / Fondos Propios. Rendimiento generado por cada euro aportado por los socios (Ideal > 15%).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_total_activos",
      label: "[Solvencia] Total Activos",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Valor global de todos los bienes, derechos y recursos de la empresa.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_total_deudas",
      label: "[Solvencia] Total Deudas",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Suma de todas las obligaciones exigibles a corto y largo plazo.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_patrimonio_neto",
      label: "[Solvencia] Patrimonio Neto",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Diferencia entre activos totales y deudas totales (valor contable real de los socios).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_realizable",
      label: "[Balance Base] Realizable (Cobros < 12m)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Facturas emitidas pendientes de cobrar a clientes a menos de 12 meses.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_existencias",
      label: "[Balance Base] Existencias (Stock)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description: "Valoración contable de mercancías en almacén.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_exigible_corto_plazo",
      label: "[Balance Base] Exigible Corto Plazo",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Deudas comerciales, impuestos y préstamos con vencimiento menor a 12 meses.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_exigible_largo_plazo",
      label: "[Balance Base] Exigible Largo Plazo",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Deudas bancarias, pólizas e hipotecas con vencimiento superior a 12 meses.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_activo_no_corriente",
      label: "[Balance Base] Activo No Corriente (Inmovilizado)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Valor de maquinaria, vehículos, inmuebles y equipos propios.",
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
      defaultValue: "Oculto",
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
      id: "widget_compare_facturacion_vs_cobros",
      label: "[Pulso Mes] Facturación vs Cobros (Devengo vs Caja)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la comparativa entre la facturación neta devengada y los cobros reales ingresados en banco.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_gastos_vs_pagos",
      label: "[Pulso Mes] Gastos Devengados vs Pagos Realizados",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la comparativa entre los gastos devengados y los pagos efectivamente salidos del banco.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_presupuesto_ventas",
      label: "[Pulso Mes] Presupuesto vs Real (Desviación)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la desviación entre el presupuesto planificado y las ventas netas reales del mes.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_crecimiento_yoy",
      label: "[Pulso Mes] Crecimiento Interanual (YoY)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la comparativa de ventas frente al mismo mes del año anterior eliminando la estacionalidad.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_cce",
      label: "[Pulso Mes] Ciclo Conversión de Efectivo (CCE)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el KPI definitivo de circulante en días: DSO (Cobro) + DIO (Stock) - DPO (Pago).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_conversion_caja",
      label: "[Pulso Mes] Calidad del Beneficio (Conversión a Caja)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra qué porcentaje del beneficio contable devengado (EBITDA) se traduce en dinero real ingresado en banco.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ebitda_mes",
      label: "[Pulso Mes] EBITDA Mensual (Últimos 30 días)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Beneficio operativo del mes actual aislado del acumulado anual.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_margen_bruto",
      label: "[Pulso Mes] Margen Bruto (%)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Rentabilidad pura del producto/servicio (Ventas - Costes Directos) / Ventas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_margen_neto",
      label: "[Pulso Mes] Margen Neto (%)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Beneficio neto final tras estructura, amortizaciones, intereses e impuestos entre ventas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_punto_equilibrio",
      label: "[Pulso Mes] Punto de Equilibrio (€ / Break-even)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Facturación mínima necesaria este mes para no tener pérdidas (Gastos Fijos / Margen Bruto %).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_cce",
      label: "[Pulso Mes] Ciclo de Conversión de Efectivo (Días)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Días que la tesorería permanece atrapada en el ciclo operativo (DSO + DIO - DPO).",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_dias_cobro_dso",
      label: "[Pulso Mes] Días de Cobro (DSO)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Días promedio que tarda la empresa en cobrar las facturas emitidas a clientes.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_dias_inventario_dio",
      label: "[Pulso Mes] Días de Inventario (DIO)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Días promedio que las existencias permanecen en almacén antes de su venta.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_dias_pago_dpo",
      label: "[Pulso Mes] Días de Pago (DPO)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Días promedio que tarda la empresa en pagar a sus proveedores y acreedores.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_rentabilidad_empleado",
      label: "[Pulso Mes] Rentabilidad por Empleado",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Beneficio operativo mensual generado por cada trabajador activo en plantilla.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_crecimiento_mom",
      label: "[Pulso Mes] Crecimiento MoM (%)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Variación porcentual de ventas respecto al mes inmediatamente anterior.",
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
      defaultValue: "Oculto",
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
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra qué porcentaje del beneficio se ha cobrado realmente.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_hucha_fiscal",
      label: "[Fiscal] Provisión Fiscal Real (Hucha)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra la comparativa de la hucha fiscal: IVA Repercutido + IRPF Retenido + Provisión Impuesto Sociedades.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_compare_ratio_iva",
      label: "[Fiscal] Ratio de IVA (Soportado vs Repercutido)",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra si la empresa financia a Hacienda comparando el IVA de compras frente al IVA de ventas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_provision_fiscal_real",
      label: "[Fiscal] Provisión Fiscal Real Mensual",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Hucha fiscal mensual. Importe total que se debe bloquear mentalmente o apartar en otra cuenta.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_tasa_impositiva_efectiva",
      label: "[Fiscal] Tasa Impositiva Efectiva",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Impuestos sobre Sociedades / Beneficio Bruto. Refleja el porcentaje real de carga fiscal tras deducciones.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_ratio_iva",
      label: "[Fiscal] Ratio IVA Soportado / Repercutido",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "IVA de compras / IVA de ventas. Si es > 100%, la empresa financia a Hacienda.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_fondo_impuestos_apartado",
      label: "[Fiscal] Fondo Reservado en Bancos",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Saldo disponible en cuentas clasificadas para impuestos o reservas.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_kpi_blindaje_fiscal",
      label: "[Fiscal] Blindaje Reserva Fiscal (%)",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Porcentaje del pasivo fiscal que ya está efectivamente reservado en cuentas protegidas.",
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
      id: "widget_forecast_pagos",
      label: "[Operaciones] Previsión Próximos Pagos",
      defaultValue: "Visible",
      options: ["Visible", "Oculto"],
      description:
        "Muestra los próximos vencimientos de compras y pagos pendientes.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_metrics_calendario_fiscal",
      label: "[Operaciones] Calendario Fiscal AEAT & Reservas",
      defaultValue: "Oculto",
      options: ["Visible", "Oculto"],
      description:
        "Muestra el estado de la reserva fiscal y próximos impuestos a liquidar.",
    }),
    Object.freeze({
      type: "dropdown",
      id: "widget_metrics_desglose_pagos",
      label: "[Costes/Flujos] Desglose de Pagos por Naturaleza",
      defaultValue: "Oculto",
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
