/** Motor de compilación visual y requests del Advanced Sheets Service. */

function ensureSystemSheet(definition, spreadsheet, options) {
  const buildOptions = options || {};
  let sheet = spreadsheet.getSheetByName(definition.name);
  const created = !sheet;
  if (created) {
    if (buildOptions.batchContext) {
      sheet = null;
    } else {
      const insertIndex = Math.min(Math.max(definition.order, 1), spreadsheet.getSheets().length + 1);
      sheet = spreadsheet.insertSheet(definition.name, insertIndex, {
        rows: definition.rows,
        columns: definition.columns
      });
    }
  }
  const metadata = sheet
    ? {
      sheetId: sheet.getSheetId(),
      index: sheet.getIndex() - 1,
      maxRows: sheet.getMaxRows(),
      maxColumns: sheet.getMaxColumns(),
      hidden: sheet.isSheetHidden(),
      hasFilter: Boolean(sheet.getFilter()),
      hasSystemProtection: sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET)
        .some(protection => protection.getDescription() === CONFIG.protectionSignature)
    }
    : {
      sheetId: allocateBatchSheetId_(buildOptions.batchContext),
      index: definition.order - 1,
      maxRows: definition.rows,
      maxColumns: definition.columns,
      hidden: !definition.visible,
      hasFilter: false,
      hasSystemProtection: false
    };
  if (!created && !buildOptions.forceReconcile && isConfiguredSheet(sheet, definition)) {
    ensureConfiguredSheetPolicy_(spreadsheet.getId(), sheet, definition, metadata, buildOptions.batchContext);
    return sheet;
  }

  const requests = definition.builder(sheet, definition, {
    created,
    forceReconcile: buildOptions.forceReconcile === true,
    seedConfig: buildOptions.seedConfig === true,
    spreadsheetId: spreadsheet.getId(),
    metadata
  });
  if (buildOptions.batchContext) {
    buildOptions.batchContext.requests.push(...requests);
  } else if (requests.length > 0) {
    Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheet.getId());
  }
  sheet = spreadsheet.getSheetByName(definition.name);
  return sheet;
}

function buildConfiguredSheet(sheet, definition) {
  const options = arguments[2] || {};
  const template = getHeaderTemplate(definition.headerTemplate);
  const metadata = options.metadata || {};
  const sheetId = metadata.sheetId;
  const requests = [];

  if (options.created) {
    requests.push({ addSheet: {
      properties: {
        sheetId,
        title: definition.name,
        index: Math.max(definition.order - 1, 0),
        gridProperties: { rowCount: definition.rows, columnCount: definition.columns },
        hidden: !definition.visible,
        tabColor: hexToColor_(definition.tabColor)
      }
    } });
  }

  const maxRows = metadata.maxRows || definition.rows;
  const maxColumns = metadata.maxColumns || definition.columns;
  appendDimensionTrimRequests_(requests, sheetId, maxRows, maxColumns, definition);
  appendSheetPropertiesRequest_(requests, sheetId, definition, metadata.index, options.created);
  appendHeaderRequests_(requests, sheetId, definition, template);
  appendConfigBodyRequests_(requests, sheetId, definition, options.created, options);
  appendCanvasRequests_(requests, sheetId, definition, options.created, options);
  appendSeededTableRequests_(requests, sheetId, definition, options.created, options);
  appendEngineRequests_(requests, sheetId, definition, options.created, options);
  appendFormatRequests_(requests, sheetId, definition, template, Math.max(maxRows, definition.rows));
  appendColumnWidthRequests_(requests, sheetId, definition);
  appendSheetPolicyRequests_(requests, sheetId, definition, metadata);
  return requests;
}

function appendCanvasRequests_(requests, sheetId, definition, created, options) {
  if (!created || definition.bodyTemplate !== BODY_TEMPLATES.CANVAS) return;

  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 0, endRowIndex: definition.rows, startColumnIndex: 0, endColumnIndex: definition.columns },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(STYLES.canvas.background) } },
    fields: "userEnteredFormat.backgroundColor"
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
}

function allocateBatchSheetId_(batchContext) {
  const createSheetId = () => Math.floor(Math.random() * 2147483646) + 1;
  let sheetId = createSheetId();
  while (batchContext.usedSheetIds[sheetId]) sheetId = createSheetId();
  batchContext.usedSheetIds[sheetId] = true;
  return sheetId;
}

function ensureConfiguredSheetPolicy_(spreadsheetId, sheet, definition, metadata, batchContext) {
  const requests = [];
  appendSheetPropertiesRequest_(requests, metadata.sheetId, definition, metadata.index, false);
  appendSheetPolicyRequests_(requests, metadata.sheetId, definition, metadata);
  if (batchContext) batchContext.requests.push(...requests);
  else if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheetId);
}

function appendSheetPolicyRequests_(requests, sheetId, definition, metadata) {
  const template = getHeaderTemplate(definition.headerTemplate);
  if (template.filter && definition.headers.length > 0 && !metadata.hasFilter) {
    const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
    requests.push({ setBasicFilter: { filter: {
      range: { sheetId, startRowIndex: template.dataStartRow - 2, endRowIndex: Math.max(metadata.maxRows, definition.rows), startColumnIndex: 0, endColumnIndex: headers.length }
    } } });
  }
}

function appendDimensionTrimRequests_(requests, sheetId, maxRows, maxColumns, definition) {
  const targetColumns = Math.max(definition.columns, 1);
  if (maxColumns > targetColumns) {
    requests.push({ deleteDimension: { range: { sheetId, dimension: "COLUMNS", startIndex: targetColumns, endIndex: maxColumns } } });
  } else if (maxColumns < targetColumns) {
    requests.push({ appendDimension: { sheetId, dimension: "COLUMNS", length: targetColumns - maxColumns } });
  }
  if ((definition.formats || []).length === 0) {
    const targetRows = Math.max(definition.rows, 1);
    if (maxRows > targetRows) {
      requests.push({ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: targetRows, endIndex: maxRows } } });
    } else if (maxRows < targetRows) {
      requests.push({ appendDimension: { sheetId, dimension: "ROWS", length: targetRows - maxRows } });
    }
  }
}

function appendSheetPropertiesRequest_(requests, sheetId, definition, currentIndex, created) {
  const properties = {
    index: Math.max(definition.order - 1, 0),
    hidden: !definition.visible,
    gridProperties: {
      frozenRowCount: getHeaderTemplate(definition.headerTemplate).frozenRows,
      hideGridlines: definition.gridlines === true
    },
    tabColor: hexToColor_(definition.tabColor)
  };
  const fields = ["hidden", "gridProperties.frozenRowCount", "gridProperties.hideGridlines", "tabColor"];
  if (created || currentIndex !== properties.index) fields.unshift("index");
  else delete properties.index;
  requests.push({ updateSheetProperties: { properties: Object.assign({ sheetId }, properties), fields: fields.join(",") } });
}

function appendHeaderRequests_(requests, sheetId, definition, template) {
  if (template.headerRows === 0 || definition.headers.length === 0) return;
  const expected = Array.isArray(definition.headers[0]) ? definition.headers : [definition.headers];
  requests.push({ updateCells: {
    rows: expected.map(row => ({
      values: row.map(value => {
        const stringValue = String(value);
        return stringValue.startsWith("=")
          ? { userEnteredValue: { formulaValue: stringValue } }
          : { userEnteredValue: { stringValue } };
      })
    })),
    fields: "userEnteredValue",
    start: { sheetId, rowIndex: 0, columnIndex: 0 }
  } });
  const style = STYLES.headers[definition.format] || STYLES.headers.default;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 0, endRowIndex: template.headerRows, startColumnIndex: 0, endColumnIndex: expected[0].length },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(template.colorFromTab ? definition.tabColor : style.background), textFormat: { foregroundColor: hexToColor_(style.foreground), bold: style.weight === "bold" } } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } });
}

function appendConfigBodyRequests_(requests, sheetId, definition, created, options) {
  options = options || {};
  if ((!created && !options.seedConfig && !options.forceReconcile) || definition.bodyTemplate !== BODY_TEMPLATES.CONFIGURATION) return;
  const startRowIndex = 1;
  const endRowIndex = startRowIndex + SETTINGS_LAYOUT.length;
  const wipeEndRow = Math.max(endRowIndex, definition.rows);
  requests.push({ unmergeCells: { range: { sheetId, startRowIndex, endRowIndex: wipeEndRow, startColumnIndex: 0, endColumnIndex: 3 } } });
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex, endRowIndex: wipeEndRow, startColumnIndex: 0, endColumnIndex: 3 },
    cell: {}, fields: "userEnteredValue,userEnteredFormat,dataValidation"
  } });
  requests.push({ updateCells: {
    rows: SETTINGS_LAYOUT.map(setting => ({ values: buildSettingRowValues_(setting) })),
    fields: "userEnteredValue", start: { sheetId, rowIndex: startRowIndex, columnIndex: 0 }
  } });
  SETTINGS_LAYOUT.forEach((setting, index) => {
    const rowIndex = startRowIndex + index;
    if (setting.type === "header") {
      requests.push({ mergeCells: { range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 0, endColumnIndex: 3 }, mergeType: "MERGE_ALL" } });
      requests.push({ repeatCell: {
        range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 0, endColumnIndex: 3 },
        cell: { userEnteredFormat: { backgroundColor: hexToColor_("#1f4e78"), textFormat: { foregroundColor: hexToColor_("#ffffff"), bold: true } } },
        fields: "userEnteredFormat(backgroundColor,textFormat)"
      } });
      return;
    }
    const labelStyle = STYLES.cells.label;
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 0, endColumnIndex: 1 },
      cell: { userEnteredFormat: { backgroundColor: hexToColor_(labelStyle.background), textFormat: { foregroundColor: hexToColor_(labelStyle.foreground), bold: labelStyle.weight === "bold", italic: labelStyle.italic === true }, horizontalAlignment: "RIGHT" } },
      fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)"
    } });
    const inputStyle = STYLES.cells.input;
    const valueFormat = { backgroundColor: hexToColor_(inputStyle.background), textFormat: { foregroundColor: hexToColor_(inputStyle.foreground), bold: inputStyle.weight === "bold", italic: inputStyle.italic === true } };
    if (setting.format) valueFormat.numberFormat = getSettingNumberFormat_(setting.format);
    const valueCell = { userEnteredFormat: valueFormat };
    if (setting.options) valueCell.dataValidation = { condition: { type: "ONE_OF_LIST", values: setting.options.map(option => ({ userEnteredValue: String(option) })) }, strict: true, showCustomUi: true };
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 1, endColumnIndex: 2 },
      cell: valueCell, fields: `userEnteredFormat(backgroundColor,textFormat${setting.format ? ",numberFormat" : ""})${setting.options ? ",dataValidation" : ""}`
    } });
    const descriptionStyle = STYLES.cells.description;
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 2, endColumnIndex: 3 },
      cell: { userEnteredFormat: { backgroundColor: hexToColor_(descriptionStyle.background), textFormat: { foregroundColor: hexToColor_(descriptionStyle.foreground), bold: descriptionStyle.weight === "bold", italic: descriptionStyle.italic === true } } },
      fields: "userEnteredFormat(backgroundColor,textFormat)"
    } });
  });
}

function appendSeededTableRequests_(requests, sheetId, definition, created, options) {
  if (!created || definition.bodyTemplate !== BODY_TEMPLATES.SEEDED_TABLE) return;
  let seeds = [];
  switch (definition.key) {
    case "fixed_expenses": seeds = FIXED_EXPENSES_SEEDS; break;
    case "recurring_income": seeds = RECURRING_INCOME_SEEDS; break;
    case "banks": seeds = BANKS_SEEDS; break;
    case "team": seeds = TEAM_SEEDS; break;
    case "balance_adjustments": seeds = BALANCE_ADJUSTMENTS_SEEDS; break;
    case "inventory": seeds = INVENTORY_SEEDS; break;
    default: seeds = [];
  }
  if (seeds.length === 0) return;
  const maxRows = Math.max((options && options.metadata && options.metadata.maxRows) || definition.rows, definition.rows);
  const dataStartRowIndex = 1;
  const dataEndRowIndex = maxRows;
  requests.push({ updateCells: {
    rows: seeds.map((seed, rowIdx) => ({ values: seed.map(value => {
      const sheetRow = rowIdx + 3;
      if (value === "[FORMULA]") return { userEnteredValue: { formulaValue: `=H${sheetRow}*(1+I${sheetRow}-J${sheetRow})` } };
      if (value === "[FORMULA_COSTE]") return { userEnteredValue: { formulaValue: `=C${sheetRow}*(1+D${sheetRow})` } };
      if (value === "[FORMULA_PROVISION]") return { userEnteredValue: { formulaValue: `=C${sheetRow}*(33/365)` } };
      if (typeof value === "number") return { userEnteredValue: { numberValue: value } };
      return { userEnteredValue: { stringValue: String(value) } };
    }) })),
    fields: "userEnteredValue", start: { sheetId, rowIndex: dataStartRowIndex, columnIndex: 0 }
  } });
  const inputStyle = STYLES.cells.input;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: dataStartRowIndex, endRowIndex: dataEndRowIndex, startColumnIndex: 0, endColumnIndex: definition.columns },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(inputStyle.background), textFormat: { foregroundColor: hexToColor_(inputStyle.foreground), bold: inputStyle.weight === "bold", italic: inputStyle.italic === true } } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } });
  const lockedColumns = definition.key === "fixed_expenses" || definition.key === "recurring_income" ? [10] : definition.key === "team" ? [4, 5] : [];
  const lockedStyle = STYLES.cells.description;
  lockedColumns.forEach(columnIndex => requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: dataStartRowIndex, endRowIndex: dataEndRowIndex, startColumnIndex: columnIndex, endColumnIndex: columnIndex + 1 },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(lockedStyle.background), textFormat: { foregroundColor: hexToColor_(lockedStyle.foreground), bold: lockedStyle.weight === "bold", italic: lockedStyle.italic === true } } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } }));
  if (definition.key === "fixed_expenses" || definition.key === "recurring_income") {
    [
      { columnIndex: 7, format: "currency" }, { columnIndex: 10, format: "currency" },
      { columnIndex: 8, format: "percentage" }, { columnIndex: 9, format: "percentage" }
    ].forEach(item => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, item.columnIndex, item.format));
  }
  const dateColumns = { team: [1], balance_adjustments: [0], inventory: [0] }[definition.key] || [];
  const currencyColumns = { banks: [2], team: [2, 4, 5], balance_adjustments: [2], inventory: [1, 2] }[definition.key] || [];
  const percentageColumns = definition.key === "team" ? [3] : [];
  dateColumns.forEach(columnIndex => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, columnIndex, "date"));
  currencyColumns.forEach(columnIndex => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, columnIndex, "currency"));
  percentageColumns.forEach(columnIndex => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, columnIndex, "percentage"));
}

function appendSeededFormatRequest_(requests, sheetId, startRowIndex, endRowIndex, columnIndex, format) {
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: columnIndex, endColumnIndex: columnIndex + 1 },
    cell: { userEnteredFormat: { numberFormat: getSettingNumberFormat_(format) } }, fields: "userEnteredFormat.numberFormat"
  } });
}

function appendEngineRequests_(requests, sheetId, definition, created, options) {
  if ((!created && (!options || !options.forceReconcile)) || definition.bodyTemplate !== BODY_TEMPLATES.ENGINE) return;
  requests.push({ updateCells: {
    rows: ENGINE_METRICS.map(metric => ({ values: [{ userEnteredValue: { stringValue: metric.id } }, { userEnteredValue: { stringValue: metric.label } }, { userEnteredValue: { stringValue: "" } }] })),
    fields: "userEnteredValue", start: { sheetId, rowIndex: 1, columnIndex: 0 }
  } });
  const labelStyle = STYLES.cells.label;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 1, endRowIndex: 1 + ENGINE_METRICS.length, startColumnIndex: 0, endColumnIndex: 2 },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(labelStyle.background), textFormat: { foregroundColor: hexToColor_(labelStyle.foreground), bold: labelStyle.weight === "bold", italic: labelStyle.italic === true }, horizontalAlignment: "LEFT" } },
    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)"
  } });
  const valueStyle = STYLES.cells.description;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 1, endRowIndex: 1 + ENGINE_METRICS.length, startColumnIndex: 2, endColumnIndex: 3 },
    cell: { userEnteredFormat: { backgroundColor: hexToColor_(valueStyle.background), textFormat: { foregroundColor: hexToColor_(valueStyle.foreground), bold: valueStyle.weight === "bold", italic: valueStyle.italic === true } } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } });
  ENGINE_METRICS.forEach((metric, index) => requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: index + 1, endRowIndex: index + 2, startColumnIndex: 2, endColumnIndex: 3 },
    cell: { userEnteredFormat: { numberFormat: getSettingNumberFormat_(metric.format) } }, fields: "userEnteredFormat.numberFormat"
  } }));

  const engineMetricIds = ENGINE_METRICS.map(metric => metric.id);
  const existingNamedRanges = Sheets.Spreadsheets.get(options.spreadsheetId, {
    fields: "namedRanges(namedRangeId,name)"
  }).namedRanges || [];
  existingNamedRanges
    .filter(namedRange => engineMetricIds.includes(namedRange.name))
    .forEach(namedRange => requests.push({ deleteNamedRange: { namedRangeId: namedRange.namedRangeId } }));
  ENGINE_METRICS.forEach((metric, index) => requests.push({ addNamedRange: {
    namedRange: {
      name: metric.id,
      range: { sheetId, startRowIndex: index + 1, endRowIndex: index + 2, startColumnIndex: 2, endColumnIndex: 3 }
    }
  } }));
}

function buildSettingRowValues_(setting) {
  if (setting.type === "header") return [{ userEnteredValue: { stringValue: setting.label } }, {}, {}];
  const value = typeof setting.defaultValue === "number"
    ? { numberValue: setting.defaultValue }
    : { stringValue: String(setting.defaultValue) };
  return [
    { userEnteredValue: { stringValue: setting.label } },
    { userEnteredValue: value },
    { userEnteredValue: { stringValue: setting.description || "" } }
  ];
}

function getSettingNumberFormat_(format) {
  if (format === "date") return { type: "DATE", pattern: "dd/mm/yyyy" };
  if (format === "percentage") return { type: "PERCENT", pattern: "0.00%" };
  if (format === "currency") return { type: "CURRENCY", pattern: "#,##0.00 €" };
  return { type: "NUMBER", pattern: "#,##0.00" };
}

function appendFormatRequests_(requests, sheetId, definition, template, maxRows) {
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
  (definition.formats || []).forEach(format => format.headers.forEach(header => {
    const column = headers.indexOf(header);
    if (column < 0) return;
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: template.dataStartRow - 1, endRowIndex: maxRows, startColumnIndex: column, endColumnIndex: column + 1 },
      cell: { userEnteredFormat: { numberFormat: { type: format.pattern === STYLES.format.date ? "DATE" : "NUMBER", pattern: format.pattern } } },
      fields: "userEnteredFormat.numberFormat"
    } });
  }));
}

function appendColumnWidthRequests_(requests, sheetId, definition) {
  if (!definition.headers || definition.headers.length === 0) return;
  const widths = SYSTEM_COLUMN_WIDTHS[definition.profile] || {};
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
  const template = getHeaderTemplate(definition.headerTemplate);
  const filterPaddingPx = template.filter ? 32 : 0;
  headers.forEach((header, index) => {
    if (!widths[header]) return;
    requests.push({ updateDimensionProperties: {
      range: { sheetId, dimension: "COLUMNS", startIndex: index, endIndex: index + 1 },
      properties: { pixelSize: widths[header] + filterPaddingPx },
      fields: "pixelSize"
    } });
  });
}
