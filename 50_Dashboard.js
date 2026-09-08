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
  const lastSync = getLastSuccessfulSync_(ss);
  const lastSyncFormula = buildLastSyncFormula_(lastSync, ss.getSpreadsheetLocale());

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
    // Añadimos note: "" para forzar el borrado de comentarios antiguos
    cell: { note: "", userEnteredFormat: { backgroundColor: hexToColor_(STYLES.canvas.background) } },
    // Añadimos ,note a la máscara de campos
    fields: "userEnteredValue,userEnteredFormat,dataValidation,note"
  } });

  // 2. Orquestar Pintores
  const conditionalRules = [];
  layout.forEach(widget => {
    if (widget.type === "LAST_SYNC") appendLastSyncRequests_(requests, sheetId, widget, lastSyncFormula);
    else if (widget.type === "SECTION_TITLE") appendSectionTitleRequests_(requests, sheetId, widget);
    else if (widget.type === "KPI_CARD") appendKpiCardRequests_(requests, sheetId, widget, dashboard, conditionalRules);
    else if (widget.type === "DATA_LIST") appendDataListRequests_(requests, sheetId, widget, getDashboardDataListRows_(ss, widget));
    // TODO: [POST-MVP] Añadir aquí: else if (widget.type === WIDGET_TYPES.CUSTOM_KPI_CARD) appendCustomKpiCardRequests_(...)
    // Este nuevo pintor leerá el valor y el texto directamente de la coordenada del usuario en "Mis KPIs", sin pasar por ENGINE_METRICS.
  });

  // 3. Inyección Atómica
  if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());

  // 4. Aplicar Semáforos Visuales
  if (conditionalRules.length > 0) dashboard.setConditionalFormatRules(conditionalRules);
  return dashboard;
}

function getLastSuccessfulSync_(ss) {
  const logSheet = ss.getSheetByName(getSystemSheetByKey("log").name);
  if (!logSheet || logSheet.getLastRow() < 2) return null;

  const rows = logSheet.getRange(2, 1, logSheet.getLastRow() - 1, 6).getValues();
  return selectLastSuccessfulSync_(rows);
}

function selectLastSuccessfulSync_(rows) {
  for (let index = rows.length - 1; index >= 0; index--) {
    const [timestamp, result, action, , , details] = rows[index];
    if (result !== "OK" || typeof action !== "string" || !action.startsWith("Sincronización")) continue;
    const userMatch = String(details || "").match(/\|\s*User:\s*([^|\]\r\n]+)/);
    return { row: index + 2, timestamp, user: userMatch ? userMatch[1].trim() : "Desconocido" };
  }
  return null;
}

function buildLastSyncFormula_(lastSync, locale) {
  if (!lastSync) return '="Sin sincronizaciones exitosas registradas"';

  const logName = getSystemSheetByKey("log").name;
  const formula = `="Última sincronización: "&TEXT('${logName}'!A${lastSync.row}, "dd/MM/yyyy HH:mm")&" · "&IFERROR(REGEXEXTRACT('${logName}'!F${lastSync.row}, "\\|\\s*User:\\s*([^|\\]]+)"), "Desconocido")`;
  return localizeEngineFormula_(formula, locale);
}

/** PINTOR: Indicador de Última Sincronización */
function appendLastSyncRequests_(requests, sheetId, widget, formula) {
  const r0 = widget.row - 1;
  const c0 = widget.col - 1;
  const c1 = c0 + widget.width;
  const style = STYLES.dashboard.lastSync;
  requests.push({ mergeCells: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r0 + widget.height, startColumnIndex: c0, endColumnIndex: c1 },
    mergeType: "MERGE_ALL"
  } });
  requests.push({ updateCells: {
    start: { sheetId, rowIndex: r0, columnIndex: c0 },
    rows: [{ values: [{
      userEnteredValue: { formulaValue: formula },
      userEnteredFormat: { textFormat: { foregroundColor: hexToColor_(style.foreground), fontSize: style.size }, horizontalAlignment: "RIGHT", verticalAlignment: "MIDDLE" }
    }] }],
    fields: "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)"
  } });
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
      userEnteredValue: { stringValue: ENGINE_METRICS[engineIndex].label },
      // Inyectamos la nota del catálogo (si no tiene, cadena vacía)
      note: widget.note || "",
      userEnteredFormat: { textFormat: { bold: true, foregroundColor: hexToColor_("#666666"), fontSize: 9 }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE" }
    }] }],
    // Avisamos a la API de que también vamos a actualizar el campo 'note'
    fields: "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment),note"
  } });
  requests.push({ mergeCells: {
    range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
    mergeType: "MERGE_ALL"
  } });
  const metricFormat = ENGINE_METRICS[engineIndex].format;
  requests.push({ updateCells: {
    start: { sheetId, rowIndex: r0 + 1, columnIndex: c0 },
    rows: [{ values: [{
      userEnteredValue: { formulaValue: `=${widget.metricId}` },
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

function getDashboardDataListRows_(ss, widget) {
  const sourceDefinition = getSystemSheetByKey(widget.sourceSheetKey);
  const sourceSheet = ss.getSheetByName(sourceDefinition.name);
  if (!sourceSheet || sourceSheet.getLastRow() < 3) return [];

  const rows = sourceSheet.getRange(3, 1, sourceSheet.getLastRow() - 2, 14).getValues();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return selectDashboardDataListRows_(rows, widget.mode, today);
}

function selectDashboardDataListRows_(rows, mode, today) {
  return rows
    .filter(row => row[9] === "NO" && row[8] instanceof Date)
    .filter(row => mode !== "overdue" || row[8] < today)
    .sort((left, right) => left[8].getTime() - right[8].getTime())
    .slice(0, 5)
    .map(row => [row[1], row[10], row[8], row[6]]);
}

function appendDataListRequests_(requests, sheetId, widget, rows) {
  const r0 = widget.row - 1;
  const c0 = widget.col - 1;
  const r1 = r0 + widget.height;
  const c1 = c0 + widget.width;
  const columns = widget.columns || [2, 4, 3, 3];
  const headers = ["Referencia", "Tercero", "Vencimiento", "Importe Total"];
  const headerStyle = STYLES.headers.data;
  const cellStyle = STYLES.cells.label;
  let columnStart = c0;

  if (widget.rightDivider) {
    requests.push({ updateBorders: {
      range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
      right: { style: "SOLID", width: 1, color: hexToColor_(STYLES.dashboard.dataList.divider) }
    } });
  }

  requests.push({ mergeCells: {
    range: { sheetId, startRowIndex: r0, endRowIndex: r0 + 1, startColumnIndex: c0, endColumnIndex: c1 },
    mergeType: "MERGE_ALL"
  } });
  requests.push({ updateCells: {
    start: { sheetId, rowIndex: r0, columnIndex: c0 },
    rows: [{ values: [{
      userEnteredValue: { stringValue: widget.title },
      userEnteredFormat: { backgroundColor: hexToColor_(headerStyle.background), textFormat: { foregroundColor: hexToColor_(headerStyle.foreground), bold: headerStyle.weight === "bold" }, horizontalAlignment: "LEFT", verticalAlignment: "MIDDLE" }
    }] }],
    fields: "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
  } });

  columns.forEach((width, index) => {
    requests.push({ mergeCells: {
      range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r0 + 2, startColumnIndex: columnStart, endColumnIndex: columnStart + width },
      mergeType: "MERGE_ALL"
    } });
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0 + 1, columnIndex: columnStart },
      rows: [{ values: [{
        userEnteredValue: { stringValue: headers[index] },
        userEnteredFormat: { backgroundColor: hexToColor_(headerStyle.background), textFormat: { foregroundColor: hexToColor_(headerStyle.foreground), bold: headerStyle.weight === "bold" }, horizontalAlignment: index === 3 ? "RIGHT" : "LEFT" }
      }] }],
      fields: "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)"
    } });
    columnStart += width;
  });

  for (let rowOffset = 0; rowOffset < 5; rowOffset++) {
    const row = rows[rowOffset] || ["", "", "", ""];
    columnStart = c0;
    columns.forEach((width, index) => {
      const value = row[index];
      const userEnteredValue = index === 3 && typeof value === "number"
        ? { numberValue: value }
        : { stringValue: index === 2 && value instanceof Date ? Utilities.formatDate(value, Session.getScriptTimeZone(), "dd/MM/yyyy") : String(value || "") };
      requests.push({ mergeCells: {
        range: { sheetId, startRowIndex: r0 + 2 + rowOffset, endRowIndex: r0 + 3 + rowOffset, startColumnIndex: columnStart, endColumnIndex: columnStart + width },
        mergeType: "MERGE_ALL"
      } });
      requests.push({ updateCells: {
        start: { sheetId, rowIndex: r0 + 2 + rowOffset, columnIndex: columnStart },
        rows: [{ values: [{
          userEnteredValue,
          userEnteredFormat: {
            backgroundColor: hexToColor_(cellStyle.background),
            textFormat: { foregroundColor: hexToColor_(cellStyle.foreground), bold: cellStyle.weight === "bold", italic: cellStyle.italic === true },
            horizontalAlignment: index === 3 ? "RIGHT" : "LEFT",
            numberFormat: index === 3 ? getSettingNumberFormat_("currency") : undefined
          }
        }] }],
        fields: index === 3 ? "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,numberFormat)" : "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)"
      } });
      columnStart += width;
    });
  }
}
