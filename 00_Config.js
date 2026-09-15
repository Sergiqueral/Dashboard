/**
 * @file 00_Config.js
 * @description Nivel: Configuración del Sistema e Infraestructura (Capa Base).
 * Responsabilidad: Parámetros constantes, límites de ejecución, convenciones de nomenclatura,
 * identidad de plataforma, resiliencia HTTP y puente dinámico al catálogo del sistema.
 * @version 2.3.0
 */

/**
 * @namespace CONFIG
 * @description Patrón: Namespace inmutable (IIFE) con soporte de memoización y doble exportación.
 */
const CONFIG = (function () {
  /**
   * @private
   * @type {Object|null} Caché privada para optimización de memoria RAM y CPU.
   */
  let _cachedSheets = null;

  return Object.freeze({
    // ==========================================================================
    // 1. IDENTIDAD, AUTORÍA Y PLATAFORMA (Agnóstico al ERP)
    // ==========================================================================

    /** @property {string} version - Versión actual del núcleo del sistema. */
    version: "2.3.0",

    /** @property {string} activeProviderProperty - Clave de almacenamiento para el proveedor ERP activo. */
    activeProviderProperty: "ACTIVE_PROVIDER",

    /** @property {string} installationModeProperty - Clave para registrar el modo de despliegue ("CLEAN", "PROVIDER:<id>", etc.). */
    installationModeProperty: "INSTALLATION_MODE",

    /**
     * @property {Object} developer - Información inmutable de autoría y contacto del desarrollador.
     */
    developer: Object.freeze({
      name: "Sergio Queral Tolos",
      brand: "SERVEIX",
      brandColor: "#007da5",
      email: "info@serveix.me",
      website: "https://www.serveix.me",
      licenseServerUrl:
        "https://script.google.com/macros/s/AKfycbx_4xBw3hJ7owz3pTQb3cd96Ocu6vN4v1MOzqi39YsKkEU5jxVOdrO7vn0wgZwdCZJ8TA/exec",
      description: "Serveix · ¡Me sirve!",
    }),

    /**
     * @function partner
     * @description Identidad del Partner / ERP activo. En la versión limpia devuelve null.
     * Si existe un conector externo, extrae sus datos dinámicamente desde su manifiesto.
     * @returns {Object|null} Objeto con los metadatos del partner o null si no hay proveedor.
     */
    get partner() {
      if (
        typeof ProviderGateway !== "undefined" &&
        ProviderGateway.getActiveProvider
      ) {
        const prov = ProviderGateway.getActiveProvider();
        if (prov) {
          if (prov.partner) return prov.partner;
          if (
            typeof prov.getManifest === "function" &&
            prov.getManifest().partner
          ) {
            return prov.getManifest().partner;
          }
        }
      }
      return null;
    },

    /** @property {string} environment - Entorno de ejecución ("DEV" o "PROD"). */
    environment: "PROD",

    /** @property {boolean} debugMode - Bandera para inyectar trazas masivas de auditoría en Storage y Gateway. */
    debugMode: false,

    // ==========================================================================
    // 2. RED Y RESILIENCIA (HTTP & Apps Script Quotas)
    // ==========================================================================

    /** @property {number} defaultPageSize - Registros por llamada API (Balance RAM vs Peticiones). */
    defaultPageSize: 100,

    /** @property {number} defaultMaxPages - Salvaguarda contra bucles infinitos por sincronización. */
    defaultMaxPages: 100,

    /** @property {number} httpAttempts - Reintentos máximos ante caídas del servidor ERP. */
    httpAttempts: 3,

    /** @property {number} retryBaseMs - Espera inicial (ms) para el algoritmo de Backoff Exponencial. */
    retryBaseMs: 1000,

    /** @property {number} retryMaxMs - Límite máximo de espera (ms) entre reintentos. */
    retryMaxMs: 10000,

    /** @property {number} executionBudgetMs - Presupuesto de tiempo nativo de Google Apps Script (5 minutos). */
    executionBudgetMs: 300000,

    /**
     * @property {Object} quotas - Límites técnicos estrictos de la plataforma Google Workspace.
     */
    quotas: Object.freeze({
      scriptExecutionMaxMs: 300000,
      batchChunkSize: 500,
      cacheTtlSeconds: 1500,
    }),

    // ==========================================================================
    // 3. CONVENCIONES DE GOOGLE SHEETS Y PREVENCIÓN DE DEUDA TÉCNICA
    // ==========================================================================

    /** @property {string} sheetPrefix - Namespace visual para evitar colisiones con hojas del usuario. */
    sheetPrefix: "[Sistema ",

    /** @property {string} protectionSignature - Firma estricta de protección de rangos de la interfaz. */
    protectionSignature: "Hoja gestionada por el sistema",

    /** @property {string} namedRangeNamespace - Prefijo lógico para proteger fórmulas del motor. */
    namedRangeNamespace: "SYS_",

    /** @property {string} isoDateFormat - Formato estándar para normalización internacional de fechas. */
    isoDateFormat: "yyyy-MM-dd",

    /** @property {boolean} trimEmptyCells - Política de rendimiento para fulminar columnas/filas vacías. */
    trimEmptyCells: true,

    // ==========================================================================
    // 4. VALORES PREESTABLECIDOS DEL SISTEMA
    // ==========================================================================

    /**
     * @property {Object} defaults - Parámetros por defecto de interfaz y modelo financiero.
     */
    defaults: Object.freeze({
      dashboardColumns: 26,
      currency: "EUR",
      currencySymbol: "€",
      syncHistoryMonths: 24,
      forecastHorizonDays: 90,
      minCashBuffer: 12000,
      minCashProtected: 2000,
    }),

    // ==========================================================================
    // 5. PUENTE AL CATÁLOGO (Lazy Evaluation + Memoization)
    // ==========================================================================

    /**
     * @function sheets
     * @description Puente dinámico hacia el catálogo de hojas (SystemCatalog).
     * Utiliza memoización para mitigar el coste de procesamiento tras la primera llamada.
     * @returns {Object|null} Diccionario con el mapa de nombres de las hojas administradas.
     */
    get sheets() {
      if (!_cachedSheets) {
        _cachedSheets =
          typeof SystemCatalog !== "undefined"
            ? SystemCatalog.getNamesMap()
            : null;
      }
      return _cachedSheets;
    },

    /**
     * @function invalidateSheetsCache
     * @description Invalida y purga la caché del mapa de nombres de hojas.
     * @returns {void}
     */
    invalidateSheetsCache: function () {
      _cachedSheets = null;
    },
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.CONFIG = CONFIG;
}
