// src/core/Menu.gs
/**
 * Registro del menú principal en Google Sheets y funciones de acceso rápido.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu(UI_TEXT.menu.mainLabel);
  menu.addItem(UI_TEXT.menu.install, 'installSystem');
  menu.addItem(UI_TEXT.menu.reconfigure, 'showConfigPage');
  menu.addItem(UI_TEXT.menu.sync, 'syncAll');
  menu.addItem(UI_TEXT.menu.dashboard, 'showDashboard');
  menu.addItem(UI_TEXT.menu.logs, 'showLogs');
  menu.addItem(UI_TEXT.menu.reset, 'resetData');
  menu.addToUi();
}

/** Placeholder for installation (creates sheets, etc.) */
function installSystem() {
  ensureSheets();
  uiShowInfo('Instalación', 'El sistema se ha instalado y las hojas están listas.');
}

/** Opens the configuration page */
function showConfigPage() {
  const html = HtmlService.createHtmlOutputFromFile('ConfigPage')
    .setTitle('Configuración del proveedor')
    .setWidth(400)
    .setHeight(300);
  SpreadsheetApp.getUi().showSidebar(html);
}

/** Opens the dashboard page */
function showDashboard() {
  const html = HtmlService.createHtmlOutputFromFile('Dashboard')
    .setTitle('Dashboard')
    .setWidth(800)
    .setHeight(600);
  SpreadsheetApp.getUi().showSidebar(html);
}

/** Opens the logs page */
function showLogs() {
  const html = HtmlService.createHtmlOutputFromFile('Logs')
    .setTitle('Logs del sistema')
    .setWidth(800)
    .setHeight(400);
  SpreadsheetApp.getUi().showSidebar(html);
}

/** Reset imported data (preserves config) */
function resetData() {
  const sheets = Object.values(CONFIG.sheets);
  // Excluir hoja de Config y Logs
  const toClear = sheets.filter(name => name !== CONFIG.sheets.config && name !== CONFIG.sheets.logs);
  toClear.forEach(name => {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
    if (sheet) sheet.clearContents();
  });
  uiShowInfo('Datos resetados', 'Se han vaciado las hojas de datos.');
}
