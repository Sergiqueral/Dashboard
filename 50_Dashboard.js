function refreshDashboard() {
  validateMvpMetrics();
  ensureSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dashboard = ss.getSheetByName(CONFIG.sheets.dashboard);
  const table = DASHBOARD_LAYOUT.table;
  const totalRows = table.firstDataRow + MVP_METRICS.length;

  // FIX: Solo descombinamos y limpiamos el rango delimitado por el Dashboard
  const activeRange = dashboard.getRange(1, 1, totalRows, table.columnCount);
  activeRange.breakApart();
  activeRange.clearContent();
  activeRange.clearFormat();

  const title = dashboard.getRange(DASHBOARD_LAYOUT.title.range).merge();
  title.setValue(DASHBOARD_LAYOUT.title.text)
    .setBackground(STYLES.dashboardTitle.background)
    .setFontColor(STYLES.dashboardTitle.foreground)
    .setFontWeight(STYLES.dashboardTitle.weight)
    .setFontSize(STYLES.dashboardTitle.size);

  const rows = [table.headers, ...MVP_METRICS.map(metric => [metric.label, metric.formula])];
  dashboard.getRange(table.headerRow, table.labelColumn, rows.length, table.columnCount).setValues(rows);
  applyHeaderStyle(dashboard.getRange(table.headerRow, table.labelColumn, 1, table.columnCount));

  const formats = MVP_METRICS.map(metric => [metric.format === "date" ? STYLES.dateFormat : STYLES.numberFormat]);
  dashboard.getRange(table.firstDataRow, table.valueColumn, formats.length, 1).setNumberFormats(formats);
  dashboard.autoResizeColumns(table.labelColumn, table.columnCount);

  return dashboard;
}