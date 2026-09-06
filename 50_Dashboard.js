function refreshDashboard() {
  validateDashboardMetrics();
  ensureSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dashboard = ss.getSheetByName(CONFIG.sheets.dashboard);
  const table = DASHBOARD_LAYOUT.table;
  const totalRows = table.firstDataRow + DASHBOARD_METRICS.length;

  // Limpieza delimitada exclusivamente a la tabla del Dashboard
  const activeRange = dashboard.getRange(1, 1, totalRows, table.columnCount);
  activeRange.breakApart();
  activeRange.clearContent();
  activeRange.clearFormat();

  // Título
  const title = dashboard.getRange(DASHBOARD_LAYOUT.title.range).merge();
  title.setValue(DASHBOARD_LAYOUT.title.text)
    .setBackground(STYLES.dashboardTitle.background)
    .setFontColor(STYLES.dashboardTitle.foreground)
    .setFontWeight(STYLES.dashboardTitle.weight)
    .setFontSize(STYLES.dashboardTitle.size);

  // Datos
  const rows = [table.headers, ...DASHBOARD_METRICS.map(metric => [metric.label, metric.formula])];
  dashboard.getRange(table.headerRow, table.labelColumn, rows.length, table.columnCount).setValues(rows);
  applyHeaderStyle(dashboard.getRange(table.headerRow, table.labelColumn, 1, table.columnCount));

  // Formatos
  const formats = DASHBOARD_METRICS.map(metric => [metric.format === "date" ? STYLES.dateFormat : STYLES.numberFormat]);
  dashboard.getRange(table.firstDataRow, table.valueColumn, formats.length, 1).setNumberFormats(formats);

  // FIX: Anchos estáticos ultra rápidos en lugar de autoResizeColumns
  dashboard.setColumnWidth(table.labelColumn, 220);
  dashboard.setColumnWidth(table.valueColumn, 140);

  return dashboard;
}