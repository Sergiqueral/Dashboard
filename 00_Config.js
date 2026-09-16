/**
 * @file 00_Config.js
 * @description Nivel: Configuración del Sistema e Infraestructura (Capa Base).
 * Responsabilidad: Parámetros constantes, límites de ejecución, convenciones de nomenclatura,
 * identidad de plataforma, resiliencia HTTP y puente dinámico al catálogo del sistema.
 * @version 2.3.2
 */

/**
 * @namespace CONFIG
 * @description Patrón: Namespace inmutable (IIFE) con soporte de memoización y compatibilidad V8/globalThis.
 */
const CONFIG = (function () {
  /**
   * @private
   * Cachés privadas para optimización de memoria RAM y ciclos de CPU.
   */
  let _cachedSheets = null;
  let _cachedPartner = undefined; // 'undefined' permite cachear 'null' como respuesta válida

  /**
   * @private
   * Límites técnicos estrictos de la plataforma Google Workspace.
   */
  const _quotas = Object.freeze({
    scriptExecutionMaxMs: 300000, // 5 minutos (límite nativo de Google Apps Script)
    batchChunkSize: 500,
    cacheTtlSeconds: 1500,
  });

  return Object.freeze({
    // ==========================================================================
    // 1. IDENTIDAD, AUTORÍA Y PLATAFORMA (Agnóstico al ERP)
    // ==========================================================================

    /** @property {string} version - Versión actual del núcleo del sistema. */
    version: "2.3.2",

    /** @property {string} environment - Entorno de ejecución ("DEV" o "PROD"). */
    environment: "PROD",

    /** @property {boolean} debugMode - Bandera para auditoría en Storage y Gateway. */
    debugMode: false,

    /**
     * @property {Object} storageKeys - Claves normalizadas para PropertiesService y Caché.
     */
    storageKeys: Object.freeze({
      activeProvider: "ACTIVE_PROVIDER",
      installationMode: "INSTALLATION_MODE",
    }),

    // Getters de retrocompatibilidad para llamadas heredadas
    get activeProviderProperty() {
      return this.storageKeys.activeProvider;
    },
    get installationModeProperty() {
      return this.storageKeys.installationMode;
    },

    /**
     * @property {Object} developer - Información inmutable de autoría y contacto.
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
     * @description Identidad del Partner / ERP activo. Utiliza memoización.
     * En modo limpio cachea 'null'; con proveedor activo cachea sus metadatos.
     * @returns {Object|null}
     */
    get partner() {
      if (_cachedPartner !== undefined) {
        return _cachedPartner;
      }

      _cachedPartner = null;
      if (
        typeof ProviderGateway !== "undefined" &&
        ProviderGateway.getActiveProvider
      ) {
        const prov = ProviderGateway.getActiveProvider();
        if (prov) {
          _cachedPartner =
            prov.partner ||
            (typeof prov.getManifest === "function"
              ? prov.getManifest().partner
              : null);
        }
      }
      return _cachedPartner;
    },

    // ==========================================================================
    // 2. RED Y RESILIENCIA (HTTP & Apps Script Quotas)
    // ==========================================================================

    defaultPageSize: 100,
    defaultMaxPages: 100,
    httpAttempts: 3,
    retryBaseMs: 1000,
    retryMaxMs: 10000,

    /**
     * Getter de retrocompatibilidad: apunta a la única fuente de verdad (_quotas).
     */
    get executionBudgetMs() {
      return _quotas.scriptExecutionMaxMs;
    },

    /** @property {Object} quotas - Límites técnicos de Google Workspace. */
    quotas: _quotas,

    // ==========================================================================
    // 3. CONVENCIONES DE GOOGLE SHEETS
    // ==========================================================================

    sheetPrefix: "[Sistema ",
    protectionSignature: "Hoja gestionada por el sistema",
    namedRangeNamespace: "CFG_",
    isoDateFormat: "yyyy-MM-dd",
    trimEmptyCells: true,

    // ==========================================================================
    // 4. VALORES PREESTABLECIDOS DEL SISTEMA
    // ==========================================================================

    defaults: Object.freeze({
      locale: "es-ES",
      dashboardColumns: 26,
      currency: "EUR",
      currencySymbol: "€",
      syncHistoryMonths: 24,
      forecastHorizonDays: 90,
      minCashBuffer: 12000,
      minCashProtected: 2000,
    }),

    // ==========================================================================
    // 5. PUENTE AL CATÁLOGO Y GESTIÓN DE CACHÉ
    // ==========================================================================

    /**
     * @function sheets
     * @description Puente dinámico memoizado hacia SystemCatalog.
     * @returns {Object|null}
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
     * @description Invalida la caché del catálogo de hojas (mantiene retrocompatibilidad).
     */
    invalidateSheetsCache: function () {
      _cachedSheets = null;
    },

    /**
     * @function invalidatePartnerCache
     * @description Invalida la caché del proveedor activo si cambia en tiempo de ejecución.
     */
    invalidatePartnerCache: function () {
      _cachedPartner = undefined;
    },

    /**
     * @function invalidateCaches
     * @description Purga todas las cachés en memoria del sistema.
     */
    invalidateCaches: function () {
      _cachedSheets = null;
      _cachedPartner = undefined;
    },
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.CONFIG = CONFIG;
}
