/**
 * Contiene parámetros constantes, límites técnicos y convenciones de nomenclatura.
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
    installationModeProperty: "INSTALLATION_MODE", // "CLEAN" o "PROVIDER:<id>" (también admite modos antiguos)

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
      badge: "Authorized Partner"
    }),

    // [POST-MVP] Preparación para entornos múltiples y auditoría profunda
    environment: "PROD",       // Opciones futuras: "DEV", "PROD" (para separar bases de datos de prueba)
    debugMode: false,          // Si es true en el futuro, inyectará logs masivos en 30_Storage.js

    // --------------------------------------------------------------------------
    // 2. RED Y RESILIENCIA (HTTP)
    // --------------------------------------------------------------------------
    defaultPageSize: 100,      // Registros por llamada (Balancea uso de RAM vs Peticiones API)
    defaultMaxPages: 100,      // Salvaguarda contra bucles infinitos (Máx 10.000 registros por sync)
    httpAttempts: 3,           // Reintentos máximos ante caídas del servidor ERP (Timeouts, 500s)
    retryBaseMs: 1000,         // Espera inicial para el Backoff Exponencial (1 segundo)
    retryMaxMs: 10000,         // Límite máximo de espera entre reintentos (10 segundos)
    executionBudgetMs: 300000, // Presupuesto de tiempo (5 minutos = Límite nativo de Apps Script)

    // --------------------------------------------------------------------------
    // 3. CONVENCIONES DE GOOGLE SHEETS Y PREVENCIÓN DE DEUDA TÉCNICA
    // --------------------------------------------------------------------------
    sheetPrefix: "[Sistema ",             // Namespace visual (Evita colisiones con hojas del usuario)
    protectionSignature: "Hoja gestionada por el sistema", // Firma estricta (Evita borrar protecciones manuales)
    namedRangeNamespace: "SYS_",          // Namespace lógico (Evita que las fórmulas del usuario rompan el Motor)
    isoDateFormat: "yyyy-MM-dd",          // Prevención contra la "Esquizofrenia Regional" de fechas
    trimEmptyCells: true,                 // Política de rendimiento: fulminar columnas/filas vacías

    // --------------------------------------------------------------------------
    // 4. PUENTE AL CATÁLOGO (Lazy Evaluation + Memoization)
    // --------------------------------------------------------------------------
    // Usamos un 'getter' dinámico para evitar errores de compilación por el orden de carga (00_ vs 01_).
    // Aplicamos "Memoización" para que el coste del bucle de SystemCatalog se pague una sola vez.
    get sheets() {
      if (!_cachedSheets) {
        _cachedSheets = SystemCatalog.getNamesMap();
      }
      return _cachedSheets;
    }
  });
})();