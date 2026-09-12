/**
 * Contiene parámetros constantes, límites técnicos y convenciones de nomenclatura.
 * No contiene lógica, servicios de Google, ni secretos (ver 04_SecurityConfig.js).
 */

// Caché privada para memoización (optimización de memoria RAM y CPU)
const CONFIG = (function () {
  let _cachedSheets = null;

  return Object.freeze({
    // --------------------------------------------------------------------------
    // 1. IDENTIDAD, AUTORÍA Y LICENCIAMIENTO
    // --------------------------------------------------------------------------
    version: "1.0.0",
    activeProviderProperty: "ACTIVE_PROVIDER",
    installationModeProperty: "INSTALLATION_MODE", // "CLEAN" o "PROVIDER:<id>" (también admite modos antiguos)
    licenseProperty: "STEL_ORDER_LICENSE_KEY",

    developer: Object.freeze({
      name: "Sergio Queral Tolos",
      brand: "Serveix",
      email: "info@serveix.me",
      website: "https://www.serveix.me",
      checkoutUrl: "https://www.serveix.me/comprar-modulo-stel-order",
      stelOrderPrice: "10 €",
      licenseType: "Pago único de por vida con derecho a actualizaciones",
      isStelOrderPartner: true,
      partnerBadge: "Partner Oficial de STEL Order",
      systemApproval: "Sistema Aprobado y Certificado por STEL Order",
      description: "Soluciones de control financiero, automatización e integración con STEL Order para Google Sheets."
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