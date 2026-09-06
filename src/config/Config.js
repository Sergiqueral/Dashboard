// src/config/Config.js
/**
 * Configuración central del proyecto.
 * Mantiene una única fuente de verdad (SSOT) para parámetros estáticos y dinámicos.
 */
const CONFIG = Object.freeze({
  // Propiedad que indica el proveedor activo (clave en `providers`).
  activeProviderProperty: "ACTIVE_PROVIDER",

  // Parámetros de control de ejecución.
  executionBudgetMs: 300000, // 5 min margen de seguridad dentro de los 6 min de Google.
  defaultPageSize: 100,
  defaultMaxPages: 100,

  // Configuración de reintentos para llamadas HTTP.
  httpAttempts: 3,
  retryBaseMs: 1000,
  retryMaxMs: 10000,
  cacheExpirationMs: 300000, // 5 min cache TTL

  // Definición de proveedores (URL base y token). Se rellenará en la UI.
  providers: {
    stelorder: { baseUrl: "https://app.stelorder.com/app", apiKey: "" }
  },

  // Nombres de hojas del libro (SSOT).
  sheets: {
    config: "Config",
    logs: "Logs",
    ventas: "Ventas",
    compras: "Compras",
    gastos: "Gastos",
    abonos: "Abonos",
    fixedExpenses: "GastosFijos",
    recurringSales: "VentasRecurrentes",
    dashboard: "Dashboard",
  },
  // Definición de KPI que aparecerán en el dashboard
  kpis: {
    monthlyRevenue: "Ingresos Mensuales",
    grossMargin: "Margen Bruto",
    dso: "DSO"
  }
});

/**
 * Helper para obtener el nombre de la hoja activa del proveedor.
 */
function getActiveProviderName() {
  const prop = getSysProperty(CONFIG.activeProviderProperty);
  return prop || null;
}

export { CONFIG, getActiveProviderName };
