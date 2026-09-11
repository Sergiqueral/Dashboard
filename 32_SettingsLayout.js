/**
 * 32_SettingsLayout.js
 * Nivel: Configuración (UI / Presentación / Dominio)
 * Responsabilidad: Catálogo declarativo e inmutable de la hoja Ajustes.
 * Contiene únicamente parámetros escalares de configuración del sistema.
 * Patrón: Namespace (IIFE) para aislar la configuración del ámbito global.
 */

const SettingsLayout = (function () {

  const LAYOUT_ARRAY = [
    // --- DATOS DE LA EMPRESA ---
    Object.freeze({ type: "header", id: "company_data", label: "DATOS DE LA EMPRESA" }),
    Object.freeze({ type: "input", id: "company_name", label: "Razón Social / Nombre", defaultValue: "Brújula Digital S.L.", description: "Nombre legal que aparecerá en los informes." }),
    Object.freeze({ type: "input", id: "company_nif", label: "NIF / CIF", defaultValue: "B00000000", description: "Identificador fiscal." }),
    Object.freeze({ type: "input", id: "company_creation_date", label: "Fecha de inicio de actividad", defaultValue: 44270, format: "date", description: "Fecha de constitución o en la que comenzaron las operaciones." }), Object.freeze({ type: "dropdown", id: "fiscal_month_start", label: "Mes inicio año fiscal", defaultValue: "Enero", options: ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"], description: "Mes en el que comienza el ejercicio contable." }),
    Object.freeze({ type: "dropdown", id: "company_type", label: "Tipo Empresa", defaultValue: "S.L.", options: ["S.L.", "S.A.", "Autónomo", "C.B."], description: "Forma jurídica de la empresa." }),

    // --- CONFIGURACIÓN FISCAL Y OBJETIVOS ---
    Object.freeze({ type: "header", id: "tax_and_targets", label: "CONFIGURACIÓN FISCAL Y OBJETIVOS" }),
    Object.freeze({ type: "number", id: "tax_irpf", label: "IRPF Predeterminado", defaultValue: 0.15, format: "percentage", description: "Porcentaje de IRPF aplicado por defecto." }),
    Object.freeze({ type: "dropdown", id: "tax_irpf_period", label: "Liquidación IRPF", defaultValue: "Trimestral", options: ["Mensual", "Trimestral", "Anual"], description: "Frecuencia de liquidación del impuesto." }),
    Object.freeze({ type: "number", id: "tax_iva", label: "IVA Predeterminado", defaultValue: 0.21, format: "percentage", description: "Tipo impositivo predeterminado si la factura no especifica otro." }),
    Object.freeze({ type: "dropdown", id: "tax_iva_period", label: "Liquidación IVA", defaultValue: "Trimestral", options: ["Mensual", "Trimestral", "Anual"], description: "Frecuencia de liquidación del impuesto." }),
    Object.freeze({ type: "dropdown", id: "tax_iva_regime", label: "Régimen de IVA", defaultValue: "General", options: ["General", "Simplificado", "Criterio de Caja", "Exento"], description: "Tratamiento fiscal aplicable a las facturas." }),
    Object.freeze({ type: "number", id: "tax_iva_prorata", label: "Prorrata de IVA deducible", defaultValue: 1.00, format: "percentage", description: "Porcentaje deducible." }),
    Object.freeze({ type: "number", id: "tax_corporate", label: "Impuesto de Sociedades", defaultValue: 0.25, format: "percentage", description: "Porcentaje para calcular la reserva del impuesto sobre el beneficio." }),

    // --- PARÁMETROS DE TESORERÍA ---
    Object.freeze({ type: "header", id: "cash_forecast", label: "PREVISIÓN Y TESORERÍA" }),
    Object.freeze({ type: "date", id: "cash_opening_date", label: "Fecha del saldo inicial", defaultValue: "", format: "date", description: "Primer día del mes al que corresponden los saldos iniciales indicados en Bancos. Es el ancla del saldo teórico." }),
    Object.freeze({ type: "date", id: "cash_current_balance_date", label: "Fecha del saldo actual", defaultValue: "", format: "date", description: "Fecha de corte de los saldos actuales introducidos manualmente en Bancos. Se usa solo para conciliación." }),
    Object.freeze({ type: "number", id: "margin_target", label: "Margen de Ganancia Objetivo", defaultValue: 0.10, format: "percentage", description: "Margen mínimo objetivo para las operaciones." }),
    Object.freeze({ type: "number", id: "min_cash", label: "Colchón de liquidez ideal", defaultValue: 12000, format: "currency", description: "Saldo bancario de seguridad para operar con normalidad." }),
    Object.freeze({ type: "number", id: "min_cash_protected", label: "Límite de caja intocable", defaultValue: 2000, format: "currency", description: "Saldo de supervivencia que no debe comprometerse." }),
    Object.freeze({ type: "number", id: "alert_iva_threshold", label: "Alerta de reserva de IVA", defaultValue: 5000, format: "currency", description: "Genera un aviso si el IVA trimestral a pagar supera este importe." }),
    Object.freeze({ type: "number", id: "payroll_day", label: "Día habitual de nóminas", defaultValue: 28, description: "Día del mes previsto para el pago de salarios." }),
    Object.freeze({ type: "number", id: "forecast_horizon", label: "Horizonte de previsión (días)", defaultValue: 90, description: "Número de días a futuro incluidos en el flujo de caja." }),
    Object.freeze({ type: "number", id: "security_reserve_months", label: "Cobertura de seguridad (meses)", defaultValue: 3, description: "Meses de gastos fijos que pueden cubrirse con la liquidez actual." }),
    Object.freeze({ type: "number", id: "available_credit", label: "Crédito disponible", defaultValue: 0, format: "currency", description: "Importe en pólizas de crédito no dispuesto." }),

    // --- ARRASTRES Y REMANENTES FISCALES ---
    Object.freeze({ type: "header", id: "tax_carryovers", label: "REMANENTES Y ARRASTRES FISCALES" }),
    Object.freeze({ type: "number", id: "pending_iva", label: "IVA pendiente de compensar", defaultValue: 0, format: "currency", description: "Importe a favor de periodos anteriores." }),
    Object.freeze({ type: "number", id: "pending_corporate_tax_base", label: "Bases imponibles negativas", defaultValue: 0, format: "currency", description: "Pérdidas de ejercicios fiscales anteriores sin compensar." }),
    Object.freeze({ type: "number", id: "pending_tax_deductions", label: "Deducciones pendientes", defaultValue: 0, format: "currency", description: "Deducciones fiscales a favor no aplicadas." }),

    // --- SINCRONIZACIÓN Y RENDIMIENTO ---
    Object.freeze({ type: "header", id: "sync_settings", label: "SINCRONIZACIÓN Y RENDIMIENTO" }),
    Object.freeze({ type: "number", id: "sync_history_months", label: "Histórico a descargar (meses)", defaultValue: 24, description: "Límite histórico para la descarga de facturas y recibos." }),

    // --- APARIENCIA DEL DASHBOARD ---
    Object.freeze({ type: "header", id: "dashboard_appearance", label: "APARIENCIA DEL DASHBOARD" }),
    Object.freeze({ type: "number", id: "dashboard_columns", label: "Columnas del Dashboard", defaultValue: 32, description: "Ancho total del Dashboard en columnas (entre 16 y 40)." })
  ];

  /**
   * Busca la definición de un parámetro por su ID.
   * @param {string} id - Identificador del ajuste.
   * @return {Object|undefined} La definición del ajuste o undefined.
   */
  LAYOUT_ARRAY.getById = function (id) {
    return this.find(setting => setting.id === id);
  };

  // Congelamos el Array contenedor general para evitar que se añadan o quiten elementos
  return Object.freeze(LAYOUT_ARRAY);
})();