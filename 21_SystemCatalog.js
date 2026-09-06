/** Catalogos declarativos del sistema: hojas, menus y constructores. */

const DATA_SHEET_FORMATS = Object.freeze([
  Object.freeze({ headers: ["Fecha documento", "Fecha pago", "Vencimiento"], pattern: STYLES.dateFormat }),
  Object.freeze({ headers: ["Base", "IVA", "Total"], pattern: STYLES.numberFormat })
]);

const SYSTEM_HEADER_TEMPLATES = Object.freeze({
  none: Object.freeze({ headerRows: 0, dataStartRow: 1, frozenRows: 0, filter: false, colorFromTab: false }),
  table: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: true, colorFromTab: true }),
  config: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: false, colorFromTab: true }),
  log: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: true, colorFromTab: true })
});

const SYSTEM_HEADER_SCHEMAS = Object.freeze({
  config: Object.freeze(["Parametro", "Valor"]),
  data: Object.freeze([
    "ID registro", "Referencia", "Fecha documento", "Concepto", "Base", "IVA", "Total",
    "Fecha pago", "Vencimiento", "Pagado", "Tercero", "Categoria", "Estado", "Proveedor"
  ]),
  dashboard: Object.freeze([]),
  log: Object.freeze(["Fecha", "Resultado", "Accion", "Registros", "Duracion ms", "Detalles"])
});

const SYSTEM_COLUMN_WIDTHS = Object.freeze({
  config: Object.freeze({ Parametro: 180, Valor: 300 }),
  data: Object.freeze({
    "ID registro": 110, Referencia: 120, "Fecha documento": 110, Concepto: 220,
    Base: 100, IVA: 100, Total: 100, "Fecha pago": 110, Vencimiento: 110,
    Pagado: 90, Tercero: 180, Categoria: 140, Estado: 110, Proveedor: 160
  }),
  log: Object.freeze({ Fecha: 150, Resultado: 100, Accion: 220, Registros: 100, "Duracion ms": 110, Detalles: 400 })
});

const LOG_FIELD_MAPPINGS = Object.freeze({
  Fecha: "timestamp",
  Resultado: "result",
  Accion: "action",
  Registros: "records",
  "Duracion ms": "durationMs",
  Detalles: "details"
});

const SYSTEM_SHEET_PROFILES = Object.freeze({
  // rows/columns: tamano de creacion. Evita el 1000x26 por defecto de Sheets en hojas que no lo necesitan.
  config: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.config, format: "config", gridlines: true, formats: [], rows: 20, columns: SYSTEM_HEADER_SCHEMAS.config.length }),
  dashboard: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.dashboard, format: "dashboard", gridlines: false, formats: [], rows: 20, columns: DASHBOARD_LAYOUT.table.columnCount }),
  data: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.data, format: "data", gridlines: false, formats: DATA_SHEET_FORMATS, rows: 10, columns: SYSTEM_HEADER_SCHEMAS.data.length }),
  log: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.log, format: "log", gridlines: false, formats: [], rows: 10, columns: SYSTEM_HEADER_SCHEMAS.log.length })
});

const SYSTEM_SHEETS = Object.freeze(SHEET_CATALOG.map(definition => Object.freeze(Object.assign(
  {},
  definition,
  SYSTEM_SHEET_PROFILES[definition.profile],
  { tabColor: STYLES.tabColors[definition.tabColorKey], builder: buildConfiguredSheet }
))));

const SYSTEM_MENU = Object.freeze({
  main: Object.freeze([
    Object.freeze({ textKey: "sync", handler: "uiSyncProvider", visibleWhen: "installed" }),
    Object.freeze({ textKey: "dashboard", handler: "refreshDashboard", visibleWhen: "installed" })
  ]),
  superadmin: Object.freeze([
    Object.freeze({ textKey: "install", handler: "install", visibleWhen: "notInstalled" }),
    Object.freeze({ textKey: "repair", handler: "uiRepairSystem", visibleWhen: "installed" }),
    Object.freeze({ textKey: "reconfigure", handler: "uiReconfigureSystem", visibleWhen: "installed" }),
    Object.freeze({ textKey: "reset", handler: "uiResetData", visibleWhen: "installed" }),
    Object.freeze({ textKey: "uninstall", handler: "uiUninstallSystem", visibleWhen: "installed" })
  ])
});

function getSystemSheetDefinitions() {
  return SYSTEM_SHEETS.slice().sort((left, right) => left.order - right.order);
}

function getSystemDataHeaders() {
  return SYSTEM_HEADER_SCHEMAS.data;
}

function validateSystemCatalog() {
  const keys = SHEET_CATALOG.map(definition => definition.key);
  const names = SYSTEM_SHEETS.map(definition => definition.name);
  const orders = SYSTEM_SHEETS.map(definition => definition.order);
  if (new Set(keys).size !== keys.length) throw new Error("Hay claves de hojas del sistema duplicadas.");
  if (new Set(names).size !== names.length) throw new Error("Hay nombres de hojas del sistema duplicados.");
  if (new Set(orders).size !== orders.length) throw new Error("Hay posiciones de hojas del sistema duplicadas.");
  if (SHEET_CATALOG.some(definition => !SYSTEM_SHEET_PROFILES[definition.profile] || !definition.tabColorKey)) {
    throw new Error("Cada hoja debe declarar un perfil y color de pestaña.");
  }
  if (SYSTEM_SHEETS.some(definition => !definition.builder || !Array.isArray(definition.headers))) {
    throw new Error("Cada hoja del sistema debe declarar constructor y cabeceras.");
  }
  return true;
}

function getSystemSheetByKey(key) {
  const definition = SYSTEM_SHEETS.find(item => item.key === key);
  if (!definition) throw new Error(`Hoja del sistema no declarada: ${key}.`);
  return definition;
}

function ensureSystemSheet(definition, spreadsheet) {
  let sheet = spreadsheet.getSheetByName(definition.name);
  const created = !sheet;
  if (created) sheet = spreadsheet.insertSheet(definition.name, { rows: definition.rows, columns: definition.columns });
  definition.builder(sheet, definition, { created });
  return sheet;
}

function buildConfiguredSheet(sheet, definition) {
  const options = arguments[2] || {};
  trimSheetToSize(sheet, definition); // Recupera el tamano declarado si el usuario expandio la hoja a mano
  const template = getHeaderTemplate(definition.headerTemplate);
  applyBodyTemplate(sheet, definition, options);
  if (template.headerRows > 0 && definition.headers.length > 0) applyConfiguredHeader(sheet, definition, template);
  applyConfiguredFormats(sheet, definition);
  if (definition.tabColor) sheet.setTabColor(definition.tabColor);
  if (typeof definition.gridlines === "boolean") sheet.setHiddenGridlines(definition.gridlines);
  if (typeof definition.frozenRows === "number") sheet.setFrozenRows(definition.frozenRows);
  applyConfiguredPosition(sheet, definition);
  applyConfiguredFilter(sheet, definition);
  if (options.created) applyConfiguredColumnWidths(sheet, definition); // Solo redibujamos anchos al crear la hoja
  applyMvpSheetPolicy(sheet, definition); // Visibilidad+proteccion en la misma pasada: sin loop final aparte
  return sheet;
}

/**
 * Aplica visibilidad y protecciones a UNA hoja, en la misma pasada de construccion.
 * Sustituye al antiguo barrido final sobre las 7 hojas (evitaba solo la duplicacion, no el round-trip).
 */
function applyMvpSheetPolicy(sheet, definition) {
  if (definition.visible && sheet.isSheetHidden()) sheet.showSheet();
  else if (!definition.visible && !sheet.isSheetHidden()) sheet.hideSheet();
  if (!definition.protected) return;
  const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
  if (protections.some(protection => protection.getDescription() === CONFIG.protectionSignature)) return;
  const protection = sheet.protect();
  protection.setWarningOnly(true);
  protection.setDescription(CONFIG.protectionSignature);
}

/**
 * Recorta filas/columnas sobrantes hasta el tamano declarado, sin tocar contenido existente.
 * Las hojas "data" nunca recortan filas: su formato ya reserva hasta defaultPageSize*defaultMaxPages
 * y encogerlas ahi haria perder el formato de las filas que un futuro sync todavia puede rellenar.
 */
function trimSheetToSize(sheet, definition) {
  const targetColumns = Math.max(definition.columns, sheet.getLastColumn());
  if (sheet.getMaxColumns() > targetColumns) sheet.deleteColumns(targetColumns + 1, sheet.getMaxColumns() - targetColumns);

  if (definition.formats.length === 0) {
    const targetRows = Math.max(definition.rows, sheet.getLastRow());
    if (sheet.getMaxRows() > targetRows) sheet.deleteRows(targetRows + 1, sheet.getMaxRows() - targetRows);
  }
}

function getHeaderTemplate(key) {
  const template = SYSTEM_HEADER_TEMPLATES[key || "none"];
  if (!template) throw new Error(`Plantilla de cabecera no declarada: ${key}.`);
  return template;
}

/** Posiciona la hoja únicamente si es estrictamente necesario, sin forzar re-renders visuals. */
function applyConfiguredPosition(sheet, definition) {
  if (!definition.order || typeof sheet.getParent !== "function") return sheet;
  if (sheet.getIndex() === definition.order) return sheet; // Ya esta en su posicion: no activamos ni movemos

  // moveActiveSheet mueve la hoja ACTIVA, no la que recibimos como argumento: hay que activarla primero.
  const spreadsheet = sheet.getParent();
  spreadsheet.setActiveSheet(sheet);
  spreadsheet.moveActiveSheet(definition.order);
  return sheet;
}

/** Aplica formatos directamente al rango visible de la hoja. */
function applyConfiguredFormats(sheet, definition) {
  const template = getHeaderTemplate(definition.headerTemplate);
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[0] : definition.headers;
  const maxRows = Math.max(sheet.getMaxRows() - template.dataStartRow + 1, 1);

  (definition.formats || []).forEach(format => {
    format.headers.forEach(header => {
      const column = headers.indexOf(header) + 1;
      if (column > 0) {
        sheet.getRange(template.dataStartRow, column, maxRows, 1).setNumberFormat(format.pattern);
      }
    });
  });
  return sheet;
}

function applyConfiguredHeader(sheet, definition, template) {
  const expected = Array.isArray(definition.headers[0]) ? definition.headers : [definition.headers];
  if (expected.length !== template.headerRows) throw new Error(`La cabecera ${definition.key} no coincide con su plantilla.`);
  const columnCount = expected[0].length;
  const current = sheet.getRange(1, 1, template.headerRows, columnCount).getDisplayValues();
  if (JSON.stringify(current) !== JSON.stringify(expected)) {
    sheet.getRange(1, 1, template.headerRows, columnCount).setValues(expected);
  }
  applyHeaderStyle(
    sheet.getRange(1, 1, template.headerRows, columnCount),
    definition.format,
    template.colorFromTab ? definition.tabColor : undefined
  );
  sheet.setFrozenRows(template.frozenRows);
  return sheet;
}

function applyConfiguredFilter(sheet, definition) {
  const template = getHeaderTemplate(definition.headerTemplate);
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[0] : definition.headers;
  if (!template.filter || headers.length === 0 || sheet.getFilter()) return sheet;
  const rowCount = CONFIG.defaultPageSize * CONFIG.defaultMaxPages;
  sheet.getRange(template.dataStartRow - 1, 1, rowCount + 1, headers.length).createFilter();
  return sheet;
}

function applyConfiguredColumnWidths(sheet, definition) {
  const widths = SYSTEM_COLUMN_WIDTHS[definition.profile] || {};
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[0] : definition.headers;
  headers.forEach((header, index) => {
    if (widths[header]) sheet.setColumnWidth(index + 1, widths[header]);
  });
  return sheet;
}

function createProjectMenu() {
  const installed = isSystemInstalled();
  const isVisible = item => !item.visibleWhen || (item.visibleWhen === "installed") === installed;
  const mainMenu = SpreadsheetApp.getUi().createMenu(UI_TEXT.menu.main);
  SYSTEM_MENU.main.filter(isVisible).forEach(item => mainMenu.addItem(UI_TEXT.menu[item.textKey], item.handler));
  const superadminItems = SYSTEM_MENU.superadmin.filter(isVisible);
  if (superadminItems.length > 0) {
    const superadminMenu = SpreadsheetApp.getUi().createMenu(UI_TEXT.menu.superadmin);
    superadminItems.forEach(item => superadminMenu.addItem(UI_TEXT.menu[item.textKey], item.handler));
    mainMenu.addSubMenu(superadminMenu);
  }
  mainMenu.addToUi();
}
