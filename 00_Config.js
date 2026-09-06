/**
 * 00_Config.js
 * Contratos y configuracion comun del sistema.
 * No accede a servicios Apps Script, secretos, proveedores ni UI.
 *
 * Responsabilidad:
 * - declarar propiedades compartidas del libro;
 * - declarar el catalogo unico de nombres y posiciones de hojas;
 * - declarar limites tecnicos comunes de lectura.
 *
 * La seguridad vive en 04_SecurityConfig.js y cada tercero en su adaptador.
 */
const SHEET_CATALOG = Object.freeze([
  Object.freeze({ key: "config", name: "Ajustes", order: 1, profile: "config", tabColorKey: "config", headerTemplate: "config", bodyTemplate: "configuration", visible: true, protected: false }),
  Object.freeze({ key: "dashboard", name: "Dashboard", order: 2, profile: "dashboard", tabColorKey: "dashboard", headerTemplate: "none", bodyTemplate: "derived", visible: true, protected: false }),
  Object.freeze({ key: "sales", name: "Ventas", order: 3, profile: "data", tabColorKey: "sales", headerTemplate: "table", bodyTemplate: "imported", visible: false, protected: true }),
  Object.freeze({ key: "purchases", name: "Compras", order: 4, profile: "data", tabColorKey: "purchases", headerTemplate: "table", bodyTemplate: "imported", visible: false, protected: true }),
  Object.freeze({ key: "refunds", name: "Abonos", order: 5, profile: "data", tabColorKey: "refunds", headerTemplate: "table", bodyTemplate: "imported", visible: false, protected: true }),
  Object.freeze({ key: "expenses", name: "Gastos", order: 6, profile: "data", tabColorKey: "expenses", headerTemplate: "table", bodyTemplate: "imported", visible: false, protected: true }),
  Object.freeze({ key: "log", name: "Logs", order: 7, profile: "log", tabColorKey: "log", headerTemplate: "log", bodyTemplate: "appendOnly", visible: false, protected: false })
]);

const SHEET_NAMES = Object.freeze(SHEET_CATALOG.reduce((names, definition) => {
  names[definition.key] = definition.name;
  return names;
}, {}));

const CONFIG = Object.freeze({
  version: "1.0.0", // Control de versiones semántico
  activeProviderProperty: "ACTIVE_PROVIDER",
  defaultPageSize: 100,
  defaultMaxPages: 100,
  httpAttempts: 3,
  retryBaseMs: 1000,
  retryMaxMs: 10000,
  executionBudgetMs: 300000,
  sheetPrefix: "[Sistema ",
  protectionSignature: "Hoja gestionada por el sistema",
  sheets: SHEET_NAMES
});
