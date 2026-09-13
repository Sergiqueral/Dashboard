/**
 * ============================================================================
 * 00_ServerConfig.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Configuración y Constantes del Servidor
 * Responsabilidad: Centralizar metadatos, nombres de hojas, credenciales y
 * parámetros de seguridad del servidor de licencias y anuncios de SERVEIX.
 * ============================================================================
 */

const ServerConfig = (function () {

  const CONFIG = Object.freeze({
    // Identidad del Proveedor
    serverName: "SERVEIX Master Control",
    brand: "SERVEIX",
    vendorName: "Sergio Queral Tolos",
    adminEmail: "info@serveix.me",
    supportEmail: "soporte@serveix.me",
    website: "https://www.serveix.me",
    version: "2.3.0",

    // Nombres de las hojas maestras en el Google Sheet de Sergio
    sheets: Object.freeze({
      licenses: "Licencias_Serveix",
      billboard: "Anuncios_Serveix"
    }),

    // Módulos soportados para distribución y control
    supportedModules: Object.freeze([
      "STEL_ORDER"
    ]),

    // Seguridad y Webhooks
    security: Object.freeze({
      // Token para autenticar peticiones administrativas o webhooks de pasarelas de pago
      webhookSecret: "SERVEIX_SECRET_WH_2026",
      keyPrefixes: Object.freeze({
        STEL_ORDER: "STEL",
        DEFAULT: "SRVX"
      })
    })
  });

  return Object.freeze({
    get: () => CONFIG,
    sheets: CONFIG.sheets,
    supportedModules: CONFIG.supportedModules,
    adminEmail: CONFIG.adminEmail,
    supportEmail: CONFIG.supportEmail,
    version: CONFIG.version
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.ServerConfig = ServerConfig;
}

