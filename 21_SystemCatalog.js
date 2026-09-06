/** Catalogos declarativos del sistema: hojas, menus y constructores. */

const DATA_SHEET_FORMATS = Object.freeze([
  Object.freeze({ headers: ["Fecha documento", "Fecha pago", "Vencimiento"], pattern: STYLES.format.date }),
  Object.freeze({ headers: ["Base", "IVA", "Total"], pattern: STYLES.format.number })
]);

const SYSTEM_HEADER_TEMPLATES = Object.freeze({
  none: Object.freeze({ headerRows: 0, dataStartRow: 1, frozenRows: 0, filter: false, colorFromTab: false }),
  table: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: true, colorFromTab: true }),
  database: Object.freeze({ headerRows: 2, dataStartRow: 3, frozenRows: 2, filter: true, colorFromTab: true }),
  config: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: false, colorFromTab: true }),
  log: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: true, colorFromTab: true })
});

const SYSTEM_HEADER_SCHEMAS = Object.freeze({
  config: Object.freeze(["Parámetro", "Valor", "Descripción"]),
  data: Object.freeze([
    ["", "", "", "TOTALES VISIBLES:", "=SUBTOTAL(109;E3:E)", "=SUBTOTAL(109;F3:F)", "=SUBTOTAL(109;G3:G)", "", "", "", "", "", "", ""],
    ["ID registro", "Referencia", "Fecha documento", "Concepto", "Base", "IVA", "Total", "Fecha pago", "Vencimiento", "Pagado", "Tercero", "Categoria", "Estado", "Proveedor"]
  ]),
  fixed_expenses: Object.freeze(["Activo", "Concepto", "Categoría", "Tercero", "Periodicidad", "Mes 1er Cargo", "Día de Cargo", "Importe Base", "% IVA", "% Ret. IRPF", "Importe Total", "Forma de Pago", "Descripción", "Notas Internas"]),
  recurring_income: Object.freeze(["Activo", "Concepto", "Categoría", "Tercero", "Periodicidad", "Mes 1er Cargo", "Día de Cargo", "Importe Base", "% IVA", "% Ret. IRPF", "Importe Total", "Forma de Cobro", "Descripción", "Notas Internas"]),
  banks: Object.freeze(["Nombre", "IBAN", "Saldo Inicial", "Uso", "Notas"]),
  team: Object.freeze(["Nombre", "Fecha Alta", "Bruto Mensual", "% SS Empresa", "Coste Mensual", "Provisión Despido", "Notas"]),
  balance_adjustments: Object.freeze(["Fecha", "Concepto", "Importe", "Categoría", "Notas"]),
  inventory: Object.freeze(["Fecha Cierre", "Valor Contable", "Ajuste", "Método", "Notas"]),
  engine: Object.freeze(["ID Métrica", "Descripción", "Valor Calculado"]),
  dashboard: Object.freeze([]),
  log: Object.freeze(["Fecha", "Resultado", "Accion", "Registros", "Duracion ms", "Detalles"])
});

const SYSTEM_COLUMN_WIDTHS = Object.freeze({
  config: Object.freeze({ "Parámetro": 220, "Valor": 250, "Descripción": 400 }),
  fixed_expenses: Object.freeze({ Activo: 70, Concepto: 200, "Categoría": 160, Tercero: 180, Periodicidad: 100, "Mes 1er Cargo": 110, "Día de Cargo": 100, "Importe Base": 110, "% IVA": 80, "% Ret. IRPF": 100, "Importe Total": 120, "Forma de Pago": 150, "Descripción": 250, "Notas Internas": 250 }),
  recurring_income: Object.freeze({ Activo: 70, Concepto: 200, "Categoría": 160, Tercero: 180, Periodicidad: 100, "Mes 1er Cargo": 110, "Día de Cargo": 100, "Importe Base": 110, "% IVA": 80, "% Ret. IRPF": 100, "Importe Total": 120, "Forma de Cobro": 150, "Descripción": 250, "Notas Internas": 250 }),
  banks: Object.freeze({ Nombre: 200, IBAN: 220, "Saldo Inicial": 120, Uso: 200, Notas: 300 }),
  team: Object.freeze({ Nombre: 200, "Fecha Alta": 110, "Bruto Mensual": 120, "% SS Empresa": 100, "Coste Mensual": 120, "Provisión Despido": 140, Notas: 300 }),
  balance_adjustments: Object.freeze({ Fecha: 110, Concepto: 200, Importe: 120, "Categoría": 160, Notas: 300 }),
  inventory: Object.freeze({ "Fecha Cierre": 110, "Valor Contable": 120, Ajuste: 120, Método: 140, Notas: 300 }),
  engine: Object.freeze({ "ID Métrica": 200, "Descripción": 300, "Valor Calculado": 150 }),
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

/** Conecta las cabeceras visuales con las claves internas del payload */
const DATA_FIELD_MAPPINGS = Object.freeze({
  "ID registro": "id",
  "Referencia": "reference",
  "Fecha documento": "date",
  "Concepto": "concept",
  "Base": "base",       // Calculado por financials
  "IVA": "tax",         // Calculado por financials
  "Total": "total",     // Calculado por financials
  "Fecha pago": "paymentDate",
  "Vencimiento": "dueDate",
  "Pagado": "isPaid",   // Booleano
  "Tercero": "thirdParty",
  "Categoria": "category",
  "Estado": "status",
  "Proveedor": "providerId"
});
/** Dimensiones iniciales reducidas para evitar procesar 1000x26 celdas por defecto */
const SYSTEM_SHEET_PROFILES = Object.freeze({
  config: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.config, format: "config", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.config.length }),
  dashboard: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.dashboard, format: "dashboard", gridlines: false, formats: [], rows: 20, columns: DASHBOARD_LAYOUT.table.columnCount }),
  data: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.data, format: "data", gridlines: false, formats: DATA_SHEET_FORMATS, rows: 10, columns: SYSTEM_HEADER_SCHEMAS.data[1].length }),
  fixed_expenses: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.fixed_expenses, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.fixed_expenses.length }),
  recurring_income: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.recurring_income, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.recurring_income.length }),
  banks: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.banks, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.banks.length }),
  team: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.team, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.team.length }),
  balance_adjustments: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.balance_adjustments, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.balance_adjustments.length }),
  inventory: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.inventory, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.inventory.length }),
  engine: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.engine, format: "config", gridlines: true, formats: [], rows: 50, columns: 3 }),
  log: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.log, format: "log", gridlines: false, formats: [], rows: 10, columns: SYSTEM_HEADER_SCHEMAS.log.length })
});

const SYSTEM_SHEETS = Object.freeze(SHEET_CATALOG.map(definition => Object.freeze(Object.assign(
  {},
  definition,
  SYSTEM_SHEET_PROFILES[definition.profile],
  { tabColor: STYLES.tabColors[definition.tabColorKey], builder: buildConfiguredSheet }
))));

/** Catálogo declarativo de menús y submenús de la interfaz. */
const MENU_CATALOG = Object.freeze([
  // Menú Raíz: Operaciones diarias del usuario (Seguras, sin contraseña)
  Object.freeze({
    type: "main",
    items: Object.freeze([
      Object.freeze({ textKey: "sync", handler: "uiSyncProvider" }),
      Object.freeze({ textKey: "dashboard", handler: "refreshDashboard" })
    ])
  }),
  // Submenú Superadmin: Acciones de ciclo de vida e infraestructura (Protegidas)
  Object.freeze({
    type: "submenu",
    textKey: "superadmin",
    items: Object.freeze([
      Object.freeze({
        textKey: "install",
        handler: "uiInstallSystem",
        condition: () => !isSystemInstalled() // Muestra "Instalar" SOLO si NO está instalado
      }),
      Object.freeze({
        textKey: "repair",
        handler: "uiRepairSystem",
        condition: () => isSystemInstalled() // Muestra "Reparar" SOLO si está instalado
      }),
      Object.freeze({
        textKey: "reconfigure",
        handler: "uiReconfigureSystem",
        condition: () => isSystemInstalled() // Muestra "Cambiar proveedor" SOLO si está instalado
      }),
      Object.freeze({
        textKey: "reset",
        handler: "uiResetData",
        condition: () => isSystemInstalled() // <-- NUEVO: Muestra "Limpiar datos" SOLO si está instalado
      }),
      Object.freeze({
        textKey: "uninstall",
        handler: "uiUninstallSystem",
        condition: () => isSystemInstalled() // <-- NUEVO: Desaparece "Desinstalar" si NO está instalado
      })
    ])
  })
]);

function getSystemSheetDefinitions() {
  return SYSTEM_SHEETS.slice().sort((left, right) => left.order - right.order);
}

function getSystemDataHeaders() {
  const schema = SYSTEM_HEADER_SCHEMAS.data;
  return Array.isArray(schema[0]) ? schema[schema.length - 1] : schema;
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

/**
 * Crea la hoja directamente en la posición y dimensiones declaradas.
 * Elimina la necesidad de mover o redimensionar la hoja a posteriori.
 */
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
  appendSeededTableRequests_(requests, sheetId, definition, options.created, options);
  appendEngineRequests_(requests, sheetId, definition, options.created, options);
  appendFormatRequests_(requests, sheetId, definition, template, Math.max(maxRows, definition.rows));
  appendColumnWidthRequests_(requests, sheetId, definition);
  appendSheetPolicyRequests_(requests, sheetId, definition, metadata);
  return requests;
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

  // Ajuste bidireccional de Columnas
  if (maxColumns > targetColumns) {
    requests.push({ deleteDimension: { range: { sheetId, dimension: "COLUMNS", startIndex: targetColumns, endIndex: maxColumns } } });
  } else if (maxColumns < targetColumns) {
    requests.push({ appendDimension: { sheetId, dimension: "COLUMNS", length: targetColumns - maxColumns } });
  }

  // Ajuste bidireccional de Filas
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
  // Usamos definition.rows para no intentar modificar filas que hayan sido borradas por el Trimmer
  const wipeEndRow = Math.max(endRowIndex, definition.rows);

  // 1. Descombinar todo el rango afectado
  requests.push({ unmergeCells: {
    range: { sheetId, startRowIndex, endRowIndex: wipeEndRow, startColumnIndex: 0, endColumnIndex: 3 }
  } });

  // 2. Vaciado legal y seguro: limpiar valores, formatos y validaciones antiguas
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex, endRowIndex: wipeEndRow, startColumnIndex: 0, endColumnIndex: 3 },
    cell: {},
    fields: "userEnteredValue,userEnteredFormat,dataValidation"
  } });

  // 3. Escribir estructura nueva
  requests.push({ updateCells: {
    rows: SETTINGS_LAYOUT.map(setting => ({ values: buildSettingRowValues_(setting) })),
    fields: "userEnteredValue",
    start: { sheetId, rowIndex: startRowIndex, columnIndex: 0 }
  } });

  // 4. Aplicar estilos específicos
  SETTINGS_LAYOUT.forEach((setting, index) => {
    const rowIndex = startRowIndex + index;

    if (setting.type === "header") {
      requests.push({ mergeCells: {
        range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 0, endColumnIndex: 3 },
        mergeType: "MERGE_ALL"
      } });
      requests.push({ repeatCell: {
        range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 0, endColumnIndex: 3 },
        cell: { userEnteredFormat: {
          backgroundColor: hexToColor_("#1f4e78"),
          textFormat: { foregroundColor: hexToColor_("#ffffff"), bold: true }
        } },
        fields: "userEnteredFormat(backgroundColor,textFormat)"
      } });
      return;
    }

    // Estilo de la etiqueta (Columna A)
    const labelStyle = STYLES.cells.label;
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 0, endColumnIndex: 1 },
      cell: { userEnteredFormat: {
        backgroundColor: hexToColor_(labelStyle.background),
        textFormat: { foregroundColor: hexToColor_(labelStyle.foreground), bold: labelStyle.weight === "bold", italic: labelStyle.italic === true },
        horizontalAlignment: "RIGHT"
      } },
      fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)"
    } });

    // Estilo del valor (Columna B)
    const inputStyle = STYLES.cells.input;
    const valueFormat = {
      backgroundColor: hexToColor_(inputStyle.background),
      textFormat: { foregroundColor: hexToColor_(inputStyle.foreground), bold: inputStyle.weight === "bold", italic: inputStyle.italic === true }
    };
    if (setting.format) valueFormat.numberFormat = getSettingNumberFormat_(setting.format);
    const valueCell = { userEnteredFormat: valueFormat };

    if (setting.options) {
      valueCell.dataValidation = {
        condition: { type: "ONE_OF_LIST", values: setting.options.map(option => ({ userEnteredValue: String(option) })) },
        strict: true,
        showCustomUi: true
      };
    }

    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 1, endColumnIndex: 2 },
      cell: valueCell,
      fields: `userEnteredFormat(backgroundColor,textFormat${setting.format ? ",numberFormat" : ""})${setting.options ? ",dataValidation" : ""}`
    } });

    // Estilo de la descripción (Columna C)
    const descriptionStyle = STYLES.cells.description;
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: rowIndex, endRowIndex: rowIndex + 1, startColumnIndex: 2, endColumnIndex: 3 },
      cell: { userEnteredFormat: {
        backgroundColor: hexToColor_(descriptionStyle.background),
        textFormat: { foregroundColor: hexToColor_(descriptionStyle.foreground), bold: descriptionStyle.weight === "bold", italic: descriptionStyle.italic === true }
      } },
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
    rows: seeds.map((seed, rowIdx) => ({
      values: seed.map((value, columnIndex) => {
        const sheetRow = rowIdx + 3;
        if (value === "[FORMULA]") {
          return { userEnteredValue: { formulaValue: `=H${sheetRow}*(1+I${sheetRow}-J${sheetRow})` } };
        }
        if (value === "[FORMULA_COSTE]") {
          return { userEnteredValue: { formulaValue: `=C${sheetRow}*(1+D${sheetRow})` } };
        }
        if (value === "[FORMULA_PROVISION]") {
          return { userEnteredValue: { formulaValue: `=C${sheetRow}*(33/365)` } };
        }
        if (typeof value === "number") {
          return { userEnteredValue: { numberValue: value } };
        }
        return { userEnteredValue: { stringValue: String(value) } };
      })
    })),
    fields: "userEnteredValue",
    start: { sheetId, rowIndex: dataStartRowIndex, columnIndex: 0 }
  } });

  const inputStyle = STYLES.cells.input;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: dataStartRowIndex, endRowIndex: dataEndRowIndex, startColumnIndex: 0, endColumnIndex: definition.columns },
    cell: { userEnteredFormat: {
      backgroundColor: hexToColor_(inputStyle.background),
      textFormat: { foregroundColor: hexToColor_(inputStyle.foreground), bold: inputStyle.weight === "bold", italic: inputStyle.italic === true }
    } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } });

  const lockedColumns = definition.key === "fixed_expenses" || definition.key === "recurring_income"
    ? [10]
    : definition.key === "team" ? [4, 5] : [];
  const lockedStyle = STYLES.cells.description;
  lockedColumns.forEach(columnIndex => requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: dataStartRowIndex, endRowIndex: dataEndRowIndex, startColumnIndex: columnIndex, endColumnIndex: columnIndex + 1 },
    cell: { userEnteredFormat: {
      backgroundColor: hexToColor_(lockedStyle.background),
      textFormat: { foregroundColor: hexToColor_(lockedStyle.foreground), bold: lockedStyle.weight === "bold", italic: lockedStyle.italic === true }
    } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } }));

  [
    { columnIndex: 0, values: ["SÍ", "NO"] },
    { columnIndex: 4, values: ["Mensual", "Trimestral", "Semestral", "Anual", "Variable"] },
    { columnIndex: 5, values: ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"] },
    { columnIndex: 11, values: ["Domiciliación bancaria", "Transferencia", "Tarjeta de crédito", "Efectivo", "Stripe", "PayPal", "Remesa SEPA"] }
  ].forEach(validation => {
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: dataStartRowIndex, endRowIndex: dataEndRowIndex, startColumnIndex: validation.columnIndex, endColumnIndex: validation.columnIndex + 1 },
      cell: { dataValidation: {
        condition: { type: "ONE_OF_LIST", values: validation.values.map(value => ({ userEnteredValue: value })) },
        strict: true,
        showCustomUi: true
      } },
      fields: "dataValidation"
    } });
  });

  if (definition.key === "fixed_expenses" || definition.key === "recurring_income") {
    [
      { columnIndex: 7, format: "currency" },
      { columnIndex: 10, format: "currency" },
      { columnIndex: 8, format: "percentage" },
      { columnIndex: 9, format: "percentage" }
    ].forEach(numberColumn => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, numberColumn.columnIndex, numberColumn.format));
  }

  const dateColumns = {
    team: [1],
    balance_adjustments: [0],
    inventory: [0]
  }[definition.key] || [];
  const currencyColumns = {
    banks: [2],
    team: [2, 4, 5],
    balance_adjustments: [2],
    inventory: [1, 2]
  }[definition.key] || [];
  const percentageColumns = definition.key === "team" ? [3] : [];
  dateColumns.forEach(columnIndex => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, columnIndex, "date"));
  currencyColumns.forEach(columnIndex => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, columnIndex, "currency"));
  percentageColumns.forEach(columnIndex => appendSeededFormatRequest_(requests, sheetId, dataStartRowIndex, dataEndRowIndex, columnIndex, "percentage"));
}

function appendSeededFormatRequest_(requests, sheetId, startRowIndex, endRowIndex, columnIndex, format) {
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex, endRowIndex, startColumnIndex: columnIndex, endColumnIndex: columnIndex + 1 },
    cell: { userEnteredFormat: { numberFormat: getSettingNumberFormat_(format) } },
    fields: "userEnteredFormat.numberFormat"
  } });
}

function appendEngineRequests_(requests, sheetId, definition, created, options) {
  if (!created || definition.bodyTemplate !== BODY_TEMPLATES.ENGINE) return;

  requests.push({ updateCells: {
    rows: ENGINE_METRICS.map(metric => ({ values: [
      { userEnteredValue: { stringValue: metric.id } },
      { userEnteredValue: { stringValue: metric.label } },
      { userEnteredValue: { formulaValue: metric.formula } }
    ] })),
    fields: "userEnteredValue",
    start: { sheetId, rowIndex: 1, columnIndex: 0 }
  } });

  const labelStyle = STYLES.cells.label;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 1, endRowIndex: 1 + ENGINE_METRICS.length, startColumnIndex: 0, endColumnIndex: 2 },
    cell: { userEnteredFormat: {
      backgroundColor: hexToColor_(labelStyle.background),
      textFormat: { foregroundColor: hexToColor_(labelStyle.foreground), bold: labelStyle.weight === "bold", italic: labelStyle.italic === true },
      horizontalAlignment: "LEFT"
    } },
    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)"
  } });

  const valueStyle = STYLES.cells.description;
  requests.push({ repeatCell: {
    range: { sheetId, startRowIndex: 1, endRowIndex: 1 + ENGINE_METRICS.length, startColumnIndex: 2, endColumnIndex: 3 },
    cell: { userEnteredFormat: {
      backgroundColor: hexToColor_(valueStyle.background),
      textFormat: { foregroundColor: hexToColor_(valueStyle.foreground), bold: valueStyle.weight === "bold", italic: valueStyle.italic === true }
    } },
    fields: "userEnteredFormat(backgroundColor,textFormat)"
  } });

  ENGINE_METRICS.forEach((metric, index) => {
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: index + 1, endRowIndex: index + 2, startColumnIndex: 2, endColumnIndex: 3 },
      cell: { userEnteredFormat: { numberFormat: getSettingNumberFormat_(metric.format) } },
      fields: "userEnteredFormat.numberFormat"
    } });
  });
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

  // ¡AQUÍ ESTABA EL CÓDIGO PERDIDO!
  const widths = SYSTEM_COLUMN_WIDTHS[definition.profile] || {};
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;

  // 1. Detectamos si la hoja lleva filtro según su plantilla
  const template = getHeaderTemplate(definition.headerTemplate);

  // 2. Si lleva filtro, añadimos 32px de compensación visual para el icono
  const filterPaddingPx = template.filter ? 32 : 0;

  headers.forEach((header, index) => {
    if (!widths[header]) return;

    requests.push({ updateDimensionProperties: {
      range: { sheetId, dimension: "COLUMNS", startIndex: index, endIndex: index + 1 },
      // 3. Sumamos el ancho declarado + el padding dinámico
      properties: { pixelSize: widths[header] + filterPaddingPx },
      fields: "pixelSize"
    } });
  });
}

function hexToColor_(hex) {
  if (!hex) return undefined;
  const value = hex.replace("#", "");
  return { red: parseInt(value.substring(0, 2), 16) / 255, green: parseInt(value.substring(2, 4), 16) / 255, blue: parseInt(value.substring(4, 6), 16) / 255 };
}

/** Comprueba solo la estructura mínima necesaria para evitar una reconciliación remota completa. */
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

/**
 * Solo fuerza el cambio de hoja activa si la hoja no se encuentra en el índice objetivo.
 */
function applyConfiguredPosition(sheet, definition) {
  if (!definition.order || typeof sheet.getParent !== "function") return sheet;
  if (sheet.getIndex() === definition.order) return sheet;

  const spreadsheet = sheet.getParent();
  const activeSheet = spreadsheet.getActiveSheet();
  spreadsheet.setActiveSheet(sheet);
  spreadsheet.moveActiveSheet(definition.order);
  if (activeSheet && activeSheet.getSheetId() !== sheet.getSheetId()) {
    spreadsheet.setActiveSheet(activeSheet);
  }
  return sheet;
}

function applyConfiguredFormats(sheet, definition) {
  const template = getHeaderTemplate(definition.headerTemplate);
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
  const rowCount = Math.max(sheet.getMaxRows() - template.dataStartRow + 1, 1);
  (definition.formats || []).forEach(format => {
    const ranges = format.headers
      .map(header => headers.indexOf(header) + 1)
      .filter(column => column > 0)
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

function applyConfiguredColumnWidths(sheet, definition) {
  const widths = SYSTEM_COLUMN_WIDTHS[definition.profile] || {};
  const headers = Array.isArray(definition.headers[0]) ? definition.headers[definition.headers.length - 1] : definition.headers;
  headers.forEach((header, index) => {
    if (widths[header]) sheet.setColumnWidth(index + 1, widths[header]);
  });
  return sheet;
}

function createMenu() {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu(UI_TEXT.menu.mainLabel);

  MENU_CATALOG.forEach(group => {
    if (group.type === 'submenu') {
      const submenu = ui.createMenu(UI_TEXT.menu[group.textKey]);
      group.items.forEach(item => {
        if (item.condition && !item.condition()) return;
        submenu.addItem(UI_TEXT.menu[item.textKey], item.handler);
      });
      menu.addSubMenu(submenu);
    } else {
      group.items.forEach(item => {
        if (item.condition && !item.condition()) return;
        menu.addItem(UI_TEXT.menu[item.textKey], item.handler);
      });
    }
  });

  menu.addToUi();
}