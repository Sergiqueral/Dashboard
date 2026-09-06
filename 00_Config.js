/**
 * 00_Config.js
 * Contratos y configuración común del sistema.
 * No accede a servicios Apps Script, secretos, proveedores ni UI.
 *
 * Responsabilidad:
 * - declarar propiedades compartidas del libro;
 * - declarar límites técnicos comunes de lectura.
 *
 * La seguridad vive en 04_SecurityConfig.js y cada tercero en su adaptador.
 * El catálogo de hojas vive en 00_SheetCatalog.js.
 */

const CONFIG = Object.freeze({
  version: "1.0.0",
  activeProviderProperty: "ACTIVE_PROVIDER",
  defaultPageSize: 100,
  defaultMaxPages: 100,
  httpAttempts: 3,
  retryBaseMs: 1000,
  retryMaxMs: 10000,
  executionBudgetMs: 300000,
  sheetPrefix: "[Sistema ",
  protectionSignature: "Hoja gestionada por el sistema",

  // Consumimos el diccionario dinámicamente desde el Registro Central
  get sheets() {
    return SheetRegistry.getNamesMap();
  }
});