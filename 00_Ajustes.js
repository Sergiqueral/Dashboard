/**
 * 00_Ajustes.js
 * Nivel: Configuración del Sistema e Infraestructura (Capa Base)
 * Responsabilidad: Parámetros constantes, límites de ejecución, convenciones de nomenclatura,
 * identidad de plataforma, resiliencia HTTP y puente dinámico al catálogo del sistema.
 * 
 * Patrón: Namespace inmutable (IIFE) con soporte de memoización y doble exportación (CONFIG / AJUSTES).
 */

// Caché privada para memoización (optimización de memoria RAM y CPU)
const CONFIG = (function () {
  let _cachedSheets = null;

  return Object.freeze({
    // --------------------------------------------------------------------------
    // 1. IDENTIDAD, AUTORÍA Y PLATAFORMA (Agnóstico al ERP)
    // --------------------------------------------------------------------------
    version: "2.3.0",
    activeProviderProperty: "ACTIVE_PROVIDER",
    installationModeProperty: "INSTALLATION_MODE", // "CLEAN" o "PROVIDER:<id>" (admite modos antiguos)

    developer: Object.freeze({
      name: "Sergio Queral Tolos",
      brand: "SERVEIX",
      brandColor: "#007da5",
      email: "info@serveix.me",
      website: "https://www.serveix.me",
      licenseServerUrl: "https://script.google.com/macros/s/AKfycbzQpS8EwBfZy_serveix_licenses/exec",
      description: "Soluciones de control financiero, automatización e integración ERP para Google Sheets."
    }),

    partner: Object.freeze({
      name: "STEL Order",
      symbol: "🦍",
      brandColor: "#FD6C00",          // Color corporativo principal (Naranja 100%)
      secondaryColor: "#282848",      // Color secundario oficial (Azul oscuro)
      website: "https://www.stelorder.com/",
      partnerResourcesUrl: "https://www.stelorder.com/recursos-partner/",
      claim: "Haz tu negocio y tu vida más fácil",
      rating: "4,9/5 (+3.000 reseñas reales)",
      badge: "Solution Partner de STEL Order"
    }),

    // Entorno de ejecución y diagnóstico
    environment: "PROD",       // Opciones: "DEV", "PROD" (para separar bases de datos de prueba)
    debugMode: false,          // Si es true, inyecta trazas masivas de auditoría en Storage y Gateway

    // --------------------------------------------------------------------------
    // 2. RED Y RESILIENCIA (HTTP & Apps Script Quotas)
    // --------------------------------------------------------------------------
    defaultPageSize: 100,      // Registros por llamada (Balancea uso de RAM vs Peticiones API)
    defaultMaxPages: 100,      // Salvaguarda contra bucles infinitos (Máx 10.000 registros por sync)
    httpAttempts: 3,           // Reintentos máximos ante caídas del servidor ERP (Timeouts, 500s)
    retryBaseMs: 1000,         // Espera inicial para el Backoff Exponencial (1 segundo)
    retryMaxMs: 10000,         // Límite máximo de espera entre reintentos (10 segundos)
    executionBudgetMs: 300000, // Presupuesto de tiempo (5 minutos = Límite nativo de Apps Script)

    quotas: Object.freeze({
      scriptExecutionMaxMs: 300000, // 5 min límite de ejecución Google Apps Script
      batchChunkSize: 500,          // Límite por batchUpdate en Sheets API
      cacheTtlSeconds: 1500         // TTL para CacheService (25 minutos)
    }),

    // --------------------------------------------------------------------------
    // 3. CONVENCIONES DE GOOGLE SHEETS Y PREVENCIÓN DE DEUDA TÉCNICA
    // --------------------------------------------------------------------------
    sheetPrefix: "[Sistema ",             // Namespace visual (Evita colisiones con hojas del usuario)
    protectionSignature: "Hoja gestionada por el sistema", // Firma estricta (Evita borrar protecciones manuales)
    namedRangeNamespace: "SYS_",          // Namespace lógico (Evita que las fórmulas del usuario rompan el Motor)
    isoDateFormat: "yyyy-MM-dd",          // Prevención contra la esquizofrenia regional de fechas
    trimEmptyCells: true,                 // Política de rendimiento: fulminar columnas/filas vacías

    // --------------------------------------------------------------------------
    // 4. VALORES PREESTABLECIDOS DEL SISTEMA
    // --------------------------------------------------------------------------
    defaults: Object.freeze({
      dashboardColumns: 26,     // 24 columnas útiles (B..Y) + 2 márgenes laterales (A y Z)
      currency: "EUR",
      currencySymbol: "€",
      syncHistoryMonths: 24,
      forecastHorizonDays: 90,
      minCashBuffer: 12000,
      minCashProtected: 2000
    }),

    // --------------------------------------------------------------------------
    // 5. PUENTE AL CATÁLOGO (Lazy Evaluation + Memoization)
    // --------------------------------------------------------------------------
    // Usamos un 'getter' dinámico para evitar errores de compilación por el orden de carga (00_ vs 01_).
    // Aplicamos memoización para que el coste del bucle de SystemCatalog se pague una sola vez.
    get sheets() {
      if (!_cachedSheets) {
        _cachedSheets = typeof SystemCatalog !== "undefined" ? SystemCatalog.getNamesMap() : null;
      }
      return _cachedSheets;
    },

    /** Invalida la caché del mapa de nombres de hojas si cambian dinámicamente */
    invalidateSheetsCache: function () {
      _cachedSheets = null;
    }
  });
})();

/**
 * Alias semántico en español para coherencia con la nomenclatura del proyecto.
 * Permite usar indistintamente `AJUSTES` o `CONFIG`.
 */
const AJUSTES = CONFIG;