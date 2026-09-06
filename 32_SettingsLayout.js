/** Catálogo declarativo e inmutable de la hoja Ajustes. */
const SETTINGS_LAYOUT = Object.freeze([
  Object.freeze({ type: "header", id: "company_data", label: "DATOS DE LA EMPRESA" }),
  Object.freeze({ type: "input", id: "company_name", label: "Razón Social / Nombre", defaultValue: "Brújula Digital S.L.", description: "Nombre legal que aparecerá en los informes." }),
  Object.freeze({ type: "input", id: "company_nif", label: "NIF / CIF", defaultValue: "B00000000", description: "Identificador fiscal." }),
  Object.freeze({ type: "dropdown", id: "company_type", label: "Tipo Empresa", defaultValue: "S.L.", options: ["S.L.", "S.A.", "Autónomo"], description: "Forma jurídica de la empresa." }),
  Object.freeze({ type: "header", id: "tax_and_targets", label: "CONFIGURACIÓN FISCAL Y OBJETIVOS" }),
  Object.freeze({ type: "number", id: "tax_irpf", label: "IRPF Predeterminado", defaultValue: 0.15, format: "percentage", description: "Porcentaje de IRPF aplicado por defecto." }),
  Object.freeze({ type: "number", id: "tax_iva", label: "IVA Predeterminado", defaultValue: 0.21, format: "percentage", description: "Porcentaje de IVA aplicado por defecto." }),
  Object.freeze({ type: "number", id: "margin_target", label: "Margen de Ganancia Objetivo", defaultValue: 0.25, format: "percentage", description: "Margen mínimo objetivo para las operaciones." }),
  Object.freeze({ type: "number", id: "min_cash", label: "Saldo colchón mínimo", defaultValue: 12000, format: "currency", description: "Saldo mínimo recomendado en tesorería." }),
  Object.freeze({ type: "header", id: "cash_forecast", label: "PREVISIÓN DE TESORERÍA" }),
  Object.freeze({ type: "number", id: "payroll_day", label: "Día habitual de nóminas", defaultValue: 28, description: "Día del mes previsto para el pago de nóminas." }),
  Object.freeze({ type: "number", id: "forecast_horizon", label: "Horizonte de previsión", defaultValue: 90, description: "Número de días incluidos en la previsión." })
]);
