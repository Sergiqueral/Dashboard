/**
 * 50_Dashboard.js
 * Orquestador Visual y Pintores de Componentes (Widgets)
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

  // 1. LIMPIEZA Y AUTOCURACIÓN DEL LIENZO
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
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(STYLES.canvas.background) } },
    fields: "userEnteredValue,userEnteredFormat,dataValidation"
  } });

  // 2. Orquestar Pintores
  const conditionalRules = [];
  layout.forEach(widget => {
    if (widget.type === "SECTION_TITLE") appendSectionTitleRequests_(requests, sheetId, widget);
    else if (widget.type === "KPI_CARD") appendKpiCardRequests_(requests, sheetId, widget, dashboard, conditionalRules);
  });

  // 3. Inyección Atómica
  if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());

  // 4. Aplicar Semáforos Visuales
  if (conditionalRules.length > 0) dashboard.setConditionalFormatRules(conditionalRules);
  return dashboard;
}

/** PINTOR: Título de Sección */
function appendSectionTitleRequests_(requests, sheetId, widget) {
  const r0 = widget.row - 1;
  const c0 = widget.col - 1;
  const r1 = r0 + widget.height;
  const c1 = c0 + widget.width;

  // 1. Combinar todo el bloque horizontal
  requests.push({ mergeCells: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
    mergeType: "MERGE_ALL"
  } });

  // 2. Inyectar el texto anclando solo la celda superior izquierda
  requests.push({ updateCells: {
    start: { sheetId, rowIndex: r0, columnIndex: c0 },
    rows: [{ values: [{
      userEnteredValue: { stringValue: widget.title },
      userEnteredFormat: {
        textFormat: { bold: true, foregroundColor: hexToColor_("#444444"), fontSize: 11 },
        verticalAlignment: "BOTTOM"
      }
    }] }],
    fields: "userEnteredValue,userEnteredFormat(textFormat,verticalAlignment)"
  } });

  // 3. Pintar el borde en el rango completo
  requests.push({ updateBorders: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
    bottom: { style: "SOLID", width: 1, color: hexToColor_("#cccccc") }
  } });
}

/** PINTOR: Tarjeta KPI Gigante */
function appendKpiCardRequests_(requests, sheetId, widget, dashboardSheet, conditionalRules) {
  const r0 = widget.row - 1;
  const c0 = widget.col - 1;
  const r1 = r0 + widget.height;
  const c1 = c0 + widget.width;
  const engineIndex = ENGINE_METRICS.findIndex(m => m.id === widget.metricId);
  if (engineIndex === -1) return;

  const engineRow = engineIndex + 2;
  const engineName = getSystemSheetByKey("engine").name;

  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_("#ffffff") } },
    fields: "userEnteredFormat.backgroundColor"
  } });
  requests.push({ updateBorders: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
    top: { style: "SOLID", width: 1, color: hexToColor_("#e0e0e0") },
    bottom: { style: "SOLID", width: 1, color: hexToColor_("#e0e0e0") },
    left: { style: "SOLID", width: 1, color: hexToColor_("#e0e0e0") },
    right: { style: "SOLID", width: 1, color: hexToColor_("#e0e0e0") }
  } });
  requests.push({ mergeCells: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r0 + 1, startColumnIndex: c0, endColumnIndex: c1 },
    mergeType: "MERGE_ALL"
  } });
  requests.push({ updateCells: {
    start: { sheetId, rowIndex: r0, columnIndex: c0 },
    rows: [{ values: [{
      userEnteredValue: { formulaValue: `='${engineName}'!B${engineRow}` },
      userEnteredFormat: { textFormat: { bold: true, foregroundColor: hexToColor_("#666666"), fontSize: 9 }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE" }
    }] }],
    fields: "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)"
  } });
  requests.push({ mergeCells: {
    range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
    mergeType: "MERGE_ALL"
  } });
  const metricFormat = ENGINE_METRICS[engineIndex].format;
  requests.push({ updateCells: {
    start: { sheetId, rowIndex: r0 + 1, columnIndex: c0 },
    rows: [{ values: [{
      userEnteredValue: { formulaValue: `='${engineName}'!C${engineRow}` },
      userEnteredFormat: {
        numberFormat: getSettingNumberFormat_(metricFormat),
        textFormat: { bold: true, foregroundColor: hexToColor_("#1f4e78"), fontSize: 20 },
        horizontalAlignment: "CENTER",
        verticalAlignment: "MIDDLE"
      }
    }] }],
    fields: "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)"
  } });

  const dangerThreshold = resolveKpiThreshold_(widget, "dangerThreshold");
  const threshold = resolveKpiThreshold_(widget, "threshold");
  if (threshold === undefined || !dashboardSheet || !conditionalRules) return;

  const range = dashboardSheet.getRange(r0 + 2, c0 + 1, widget.height - 1, widget.width);
  const trafficLight = STYLES.dashboard.trafficLight;
  const dangerLimit = dangerThreshold === undefined ? threshold : dangerThreshold;

  conditionalRules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenNumberLessThan(dangerLimit)
    .setBackground(trafficLight.danger.background)
    .setFontColor(trafficLight.danger.foreground)
    .setRanges([range])
    .build());

  if (dangerLimit < threshold) {
    conditionalRules.push(SpreadsheetApp.newConditionalFormatRule()
      .whenNumberBetween(dangerLimit, threshold)
      .setBackground(trafficLight.warning.background)
      .setFontColor(trafficLight.warning.foreground)
      .setRanges([range])
      .build());
  }

  conditionalRules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenNumberGreaterThanOrEqualTo(threshold)
    .setBackground(trafficLight.success.background)
    .setFontColor(trafficLight.success.foreground)
    .setRanges([range])
    .build());
}

function resolveKpiThreshold_(widget, prefix) {
  const key = `${prefix}Key`;
  const value = `${prefix}Value`;
  if (widget[key]) return getSetting(widget[key]);
  return widget[value];
}
