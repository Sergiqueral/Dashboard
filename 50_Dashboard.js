function refreshDashboard() {
  validateDashboardMetrics();
  const ss = ensureSheets();
  const dashboard = ss.getSheetByName(CONFIG.sheets.dashboard);
  if (!dashboard) throw new Error(`No se pudo resolver la hoja ${CONFIG.sheets.dashboard} después de preparar el sistema.`);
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
    .setBackground(STYLES.dashboard.title.background)
    .setFontColor(STYLES.dashboard.title.foreground)
    .setFontWeight(STYLES.dashboard.title.weight)
    .setFontSize(STYLES.dashboard.title.size);

  // Datos
  const rows = [table.headers, ...DASHBOARD_METRICS.map(metric => [metric.label, metric.formula])];
  dashboard.getRange(table.headerRow, table.labelColumn, rows.length, table.columnCount).setValues(rows);
  applyHeaderStyle(dashboard.getRange(table.headerRow, table.labelColumn, 1, table.columnCount));

  // Formatos
  const formats = DASHBOARD_METRICS.map(metric => [metric.format === "date" ? STYLES.format.date : STYLES.format.number]);
  dashboard.getRange(table.firstDataRow, table.valueColumn, formats.length, 1).setNumberFormats(formats);

  // FIX: Anchos estáticos ultra rápidos en lugar de autoResizeColumns
  dashboard.setColumnWidth(table.labelColumn, 220);
  dashboard.setColumnWidth(table.valueColumn, 140);

  return dashboard;
}