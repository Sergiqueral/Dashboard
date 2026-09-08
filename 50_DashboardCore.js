/**
 * ============================================================================
 * 50_DashboardCore.js
 * Orquestador Visual del Dashboard
 * ============================================================================
 *
 * Este archivo actúa como el "Frontend" principal del sistema. Lee el diseño (Layout),
 * limpia el lienzo y delega el dibujo a los pintores (Painters) específicos
 * ubicados en el archivo 51_WidgetPainters.js.
 */

/**
 * Función principal que redibuja todo el Dashboard.
 * Es un proceso "Stateless" (Sin Estado): borra todo y lo vuelve a pintar.
 */
function refreshDashboard() {
  const ss = ensureSheets();
  const dashboard = ss.getSheetByName(CONFIG.sheets.dashboard);
  if (!dashboard) throw new Error(`No se pudo resolver la hoja ${CONFIG.sheets.dashboard}.`);

  invalidateSettingsCache();

  const sheetId = dashboard.getSheetId();
  const maxRows = dashboard.getMaxRows();
  const maxCols = dashboard.getMaxColumns();
  const requests = [];

  const layout = calculateLayout(DASHBOARD_WIDGETS);

  // Funciones auxiliares alojadas en 51_WidgetPainters.js
  const lastSync = getLastSuccessfulSync_(ss);
  const lastSyncFormula = buildLastSyncFormula_(lastSync, ss.getSpreadsheetLocale());

  // --------------------------------------------------------------------------
  // 1. LIMPIEZA Y AUTOCURACIÓN DEL LIENZO (El Borrador)
  // --------------------------------------------------------------------------
  requests.push({ updateSheetProperties: {
    properties: { sheetId, gridProperties: { hideGridlines: true } },
    fields: "gridProperties.hideGridlines"
  } });

  requests.push({ updateDimensionProperties: {
    range: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: 1 },
    properties: { pixelSize: STYLES.canvas.marginWidth },
    fields: "pixelSize"
  } });

  requests.push({ updateDimensionProperties: {
    range: { sheetId, dimension: "COLUMNS", startIndex: 1, endIndex: 25 },
    properties: { pixelSize: STYLES.canvas.gridWidth },
    fields: "pixelSize"
  } });

  requests.push({ updateDimensionProperties: {
    range: { sheetId, dimension: "COLUMNS", startIndex: 25, endIndex: 26 },
    properties: { pixelSize: STYLES.canvas.marginWidth },
    fields: "pixelSize"
  } });

  requests.push({ unmergeCells: {
    range: { sheetId, startRowIndex: 0, endRowIndex: maxRows, startColumnIndex: 0, endColumnIndex: maxCols }
  } });

  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 0, endRowIndex: maxRows, startColumnIndex: 0, endColumnIndex: maxCols },
    cell: { note: "", userEnteredFormat: { backgroundColor: hexToColor_(STYLES.canvas.background) } },
    fields: "userEnteredValue,userEnteredFormat,dataValidation,note"
  } });

  // --------------------------------------------------------------------------
  // 2. ORQUESTACIÓN DE PINTORES (El Enrutador)
  // --------------------------------------------------------------------------
  const conditionalRules = [];

  layout.forEach(widget => {
    // Los pintores (append...Requests_) viven en 51_WidgetPainters.js
    if (widget.type === WIDGET_TYPES.LAST_SYNC) appendLastSyncRequests_(requests, sheetId, widget, lastSyncFormula);
    else if (widget.type === WIDGET_TYPES.SECTION_TITLE) appendSectionTitleRequests_(requests, sheetId, widget);
    else if (widget.type === WIDGET_TYPES.KPI_CARD) appendKpiCardRequests_(requests, sheetId, widget, dashboard, conditionalRules);
    else if (widget.type === WIDGET_TYPES.DATA_LIST) appendDataListRequests_(requests, sheetId, widget, getDashboardDataListRows_(ss, widget));
    else if (widget.type === WIDGET_TYPES.MATRIX_GRID) appendMatrixGridRequests_(requests, sheetId, widget, ss);

    // TODO: [POST-MVP] Añadir aquí: else if (widget.type === WIDGET_TYPES.CUSTOM_KPI_CARD) appendCustomKpiCardRequests_(...)
  });

  // --------------------------------------------------------------------------
  // 3. INYECCIÓN ATÓMICA Y FORMATOS (Render Final)
  // --------------------------------------------------------------------------
  if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
  if (conditionalRules.length > 0) dashboard.setConditionalFormatRules(conditionalRules);

  return dashboard;
}