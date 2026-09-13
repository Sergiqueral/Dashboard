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

    // Google Sheet Maestro de Sergio (Base de datos central de Licencias y Anuncios)
    masterSpreadsheetId: "1S49DVSuqQLbruX3ayjJ4KaF1XmE_1-gGHvZOsq5jsGU",
    masterLicensesGid: 1617590018,

    // Nombres de las hojas maestras en el Google Sheet de Sergio (Fila 1 única fija + UUID v4)
    sheets: Object.freeze({
      licenses: "Licencias",
      billboard: "Anuncios"
    }),

    // Enlaces y recursos de entrega para el MVP comercial
    templates: Object.freeze({
      // Enlace para regalar el Dashboard Financiero Limpio (Lead Magnet gratuito)
      freeCleanSpreadsheetCopyUrl: "https://docs.google.com/spreadsheets/d/TU_ID_SPREADSHEET_LIMPIO/copy",

      // Opción B de instalación: Copia completa de Google Sheet con STEL Order preinstalado
      stelOrderSpreadsheetCopyUrl: "https://docs.google.com/spreadsheets/d/TU_ID_SPREADSHEET_STEL_ORDER/copy",

      // Opción A de instalación: Enlace directo al archivo de código del conector (Copiar y Pegar)
      stelOrderCodeUrl: "https://raw.githubusercontent.com/Sergiqueral/Dashboard/STELORDER-Dashboard_Sheets/21_StelOrderAdapter/21_StelOrderAdapter.js"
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
    masterSpreadsheetId: CONFIG.masterSpreadsheetId,
    masterLicensesGid: CONFIG.masterLicensesGid,
    sheets: CONFIG.sheets,
    templates: CONFIG.templates,
    supportedModules: CONFIG.supportedModules,
    adminEmail: CONFIG.adminEmail,
    supportEmail: CONFIG.supportEmail,
    version: CONFIG.version
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.ServerConfig = ServerConfig;
}
