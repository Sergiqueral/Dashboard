/** Utilidades nativas de hojas y validaciones de estructura. */

function hexToColor_(hex) {
  if (!hex) return undefined;
  const value = hex.replace("#", "");
  return { red: parseInt(value.substring(0, 2), 16) / 255, green: parseInt(value.substring(2, 4), 16) / 255, blue: parseInt(value.substring(4, 6), 16) / 255 };
}

function isConfiguredSheet(sheet, definition) {
  const template = getHeaderTemplate(definition.headerTemplate);
  if (template.headerRows === 0 || definition.headers.length === 0) return true;
  const expected = Array.isArray(definition.headers[0]) ? definition.headers : [definition.headers];
  const current = sheet.getRange(1, 1, template.headerRows, expected[0].length).getDisplayValues();
  return JSON.stringify(current) === JSON.stringify(expected);
}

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

function applyConfiguredPosition(sheet, definition) {
  if (!definition.order || typeof sheet.getParent !== "function") return sheet;
  if (sheet.getIndex() === definition.order) return sheet;
  const spreadsheet = sheet.getParent();
  const activeSheet = spreadsheet.getActiveSheet();
  spreadsheet.setActiveSheet(sheet);
  spreadsheet.moveActiveSheet(definition.order);
  if (activeSheet && activeSheet.getSheetId() !== sheet.getSheetId()) spreadsheet.setActiveSheet(activeSheet);
  return sheet;
}

function applyConfiguredFormats(sheet, definition) {
  const template = getHeaderTemplate(definition.headerTemplate);
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
  const rowCount = Math.max(sheet.getMaxRows() - template.dataStartRow + 1, 1);
  (definition.formats || []).forEach(format => {
    const ranges = format.headers.map(header => headers.indexOf(header) + 1).filter(column => column > 0)
      .map(column => sheet.getRange(template.dataStartRow, column, rowCount, 1).getA1Notation());
    if (ranges.length > 0) sheet.getRangeList(ranges).setNumberFormat(format.pattern);
  });
  return sheet;
}

function applyConfiguredHeader(sheet, definition, template) {
  const expected = Array.isArray(definition.headers[0]) ? definition.headers : [definition.headers];
  if (expected.length !== template.headerRows) throw new Error(`La cabecera ${definition.key} no coincide con su plantilla.`);
  const columnCount = expected[0].length;
  const current = sheet.getRange(1, 1, template.headerRows, columnCount).getDisplayValues();
  if (JSON.stringify(current) !== JSON.stringify(expected)) sheet.getRange(1, 1, template.headerRows, columnCount).setValues(expected);
  applyHeaderStyle(sheet.getRange(1, 1, template.headerRows, columnCount), definition.format, template.colorFromTab ? definition.tabColor : undefined);
  sheet.setFrozenRows(template.frozenRows);
  return sheet;
}

function applyConfiguredColumnWidths(sheet, definition) {
  const widths = SYSTEM_COLUMN_WIDTHS[definition.profile] || {};
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
  headers.forEach((header, index) => { if (widths[header]) sheet.setColumnWidth(index + 1, widths[header]); });
  return sheet;
}
