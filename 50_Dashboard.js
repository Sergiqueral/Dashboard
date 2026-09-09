/**
 * ============================================================================
 * 50_DashboardCore.js
 * Nivel: Capa de Presentación (UI / Orquestador Visual)
 * Responsabilidad: "Frontend" del sistema. Lee el diseño (Layout), limpia el lienzo
 * y delega el dibujo a los pintores (Painters) específicos.
 * Patrón: Namespace (IIFE) para aislar los pintores y utilidades del ámbito global.
 * ============================================================================
 */

const DashboardCore = (function() {


  // Nota: la implementación canónica vive en SheetUtils (23_SheetUtils.js) para evitar duplicación.
  function getSettingNumberFormat_(format) {
    return SheetUtils.getSettingNumberFormat(format);
  }

  function localizeFormula_(formula, locale) {
    return SheetUtils.localizeFormula(formula, locale);
  }

  /** Resuelve el valor de un umbral de KPI: o bien un ajuste dinámico (Key) o un literal fijo (Value). */
  function resolveKpiThreshold_(getSettingFn, widget, prefix) {
    if (widget[`${prefix}Key`]) return getSettingFn(widget[`${prefix}Key`]);
    return widget[`${prefix}Value`];
  }


  /**
   * PÚBLICA: Función principal que redibuja todo el Dashboard.
   * Es un proceso "Stateless" (Sin Estado): borra todo y lo vuelve a pintar.
   */
  function refreshDashboard() {
    const ensureShts = Core.ensureSheets;
    const invCache = SettingsReader.invalidateCache;
    const getSysSheet = SystemDefinitions.getSystemSheetByKey;
    const hexColor = SheetUtils.hexToColor;
    const getLayout = DashboardLayout.calculateLayout;

    const widgetsDef = DashboardLayout.widgets;
    const widgetTypes = DashboardLayout.types;

    const ss = ensureShts();
    const dashboard = ss.getSheetByName(CONFIG.sheets.dashboard);
    if (!dashboard) throw new Error(`No se pudo resolver la hoja ${CONFIG.sheets.dashboard}.`);

    invCache();
    CashflowMatrix.build(ss);

    const sheetId = dashboard.getSheetId();
    const maxRows = dashboard.getMaxRows();
    const maxCols = dashboard.getMaxColumns();
    const requests = [];

    const layout = getLayout(widgetsDef);
    const lastSync = getLastSuccessfulSync_(ss, getSysSheet);
    const lastSyncFormula = buildLastSyncFormula_(lastSync, ss.getSpreadsheetLocale(), getSysSheet);

    // --------------------------------------------------------------------------
    // 1. LIMPIEZA Y AUTOCURACIÓN DEL LIENZO (El Borrador)
    // --------------------------------------------------------------------------
    requests.push({ updateSheetProperties: {
      properties: { sheetId, gridProperties: { hideGridlines: true } },
      fields: "gridProperties.hideGridlines"
    } });
    requests.push({ updateDimensionProperties: {
      range: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: 1 },
      properties: { pixelSize: Styles.canvas.marginWidth },
      fields: "pixelSize"
    } });
    requests.push({ updateDimensionProperties: {
      range: { sheetId, dimension: "COLUMNS", startIndex: 1, endIndex: 25 },
      properties: { pixelSize: Styles.canvas.gridWidth },
      fields: "pixelSize"
    } });
    requests.push({ updateDimensionProperties: {
      range: { sheetId, dimension: "COLUMNS", startIndex: 25, endIndex: 26 },
      properties: { pixelSize: Styles.canvas.marginWidth },
      fields: "pixelSize"
    } });
    requests.push({ unmergeCells: {
      range: { sheetId, startRowIndex: 0, endRowIndex: maxRows, startColumnIndex: 0, endColumnIndex: maxCols }
    } });
    requests.push({ repeatCell: {
      range: { sheetId, startRowIndex: 0, endRowIndex: maxRows, startColumnIndex: 0, endColumnIndex: maxCols },
      cell: { note: "", userEnteredFormat: { backgroundColor: hexColor(Styles.canvas.background) } },
      fields: "userEnteredValue,userEnteredFormat,dataValidation,note"
    } });

    // --------------------------------------------------------------------------
    // 2. ORQUESTACIÓN DE PINTORES (El Enrutador)
    // --------------------------------------------------------------------------
    const conditionalRules = [];
    const memoryCache = {}; // Diccionario para no repetir descargas de BD
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Mapa de despacho: añadir un widget nuevo solo requiere una entrada aquí, sin tocar el resto.
    const widgetHandlers = {
      [widgetTypes.LAST_SYNC]: widget => appendLastSyncRequests_(requests, sheetId, widget, lastSyncFormula, hexColor),
      [widgetTypes.SECTION_TITLE]: widget => appendSectionTitleRequests_(requests, sheetId, widget, hexColor),
      [widgetTypes.KPI_CARD]: widget => appendKpiCardRequests_(requests, sheetId, widget, dashboard, conditionalRules, hexColor),
      [widgetTypes.MATRIX_GRID]: widget => appendMatrixGridRequests_(requests, sheetId, widget, ss, hexColor),
      [widgetTypes.DATA_LIST]: widget => {
        if (!memoryCache[widget.sourceSheetKey]) {
          memoryCache[widget.sourceSheetKey] = getDashboardDataListRows_(ss, widget, getSysSheet);
        }
        const filteredRows = selectDashboardDataListRows_(memoryCache[widget.sourceSheetKey], widget.mode, today);
        appendDataListRequests_(requests, sheetId, widget, filteredRows, hexColor);
      }
    };

    layout.forEach(widget => {
      const handler = widgetHandlers[widget.type];
      if (handler) handler(widget);
    });

    // --------------------------------------------------------------------------
    // 3. INYECCIÓN ATÓMICA Y FORMATOS (Render Final)
    // --------------------------------------------------------------------------
    if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
    if (conditionalRules.length > 0) dashboard.setConditionalFormatRules(conditionalRules);

    return dashboard;
  }


  function getLastSuccessfulSync_(ss, getSysSheetFn) {
    const logSheet = ss.getSheetByName(getSysSheetFn("log").name);
    const lastRow = logSheet ? logSheet.getLastRow() : 0;
    if (lastRow < 2) return null;

    // No hace falta releer todo el histórico: solo buscamos la sincronización exitosa más reciente.
    const MAX_LOOKBACK_ROWS = 200;
    const rowCount = Math.min(lastRow - 1, MAX_LOOKBACK_ROWS);
    const startRow = lastRow - rowCount + 1;
    const rows = logSheet.getRange(startRow, 1, rowCount, 6).getValues();
    return selectLastSuccessfulSync_(rows, startRow);
  }

  function selectLastSuccessfulSync_(rows, startRow = 2) {
    for (let index = rows.length - 1; index >= 0; index--) {
      const [timestamp, result, action, , , details] = rows[index];
      if (result !== "OK" || typeof action !== "string" || !action.startsWith("Sincronización")) continue;
      const userMatch = String(details || "").match(/\|\s*User:\s*([^|\]\r\n]+)/);
      return { row: startRow + index, timestamp, user: userMatch ? userMatch[1].trim() : "Desconocido" };
    }
    return null;
  }

  function buildLastSyncFormula_(lastSync, locale, getSysSheetFn) {
    if (!lastSync) return '="Sin sincronizaciones exitosas registradas"';
    const logName = getSysSheetFn("log").name;
    const formula = `="Última sincronización: "&TEXT('${logName}'!A${lastSync.row}, "dd/MM/yyyy HH:mm")&" · "&IFERROR(REGEXEXTRACT('${logName}'!F${lastSync.row}, "\\|\\s*User:\\s*([^|\\]]+)"), "Desconocido")`;
    return localizeFormula_(formula, locale);
  }


  /** PINTOR: Indicador de Última Sincronización (Cabecera) */
  function appendLastSyncRequests_(requests, sheetId, widget, formula, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const c1 = c0 + widget.width;
    const style = Styles.dashboard.lastSync;

    requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0, endRowIndex: r0 + widget.height, startColumnIndex: c0, endColumnIndex: c1 }, mergeType: "MERGE_ALL" } });
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0, columnIndex: c0 },
      rows: [{ values: [{
        userEnteredValue: { formulaValue: formula },
        userEnteredFormat: { textFormat: { foregroundColor: hexColor(style.foreground), fontSize: style.size }, horizontalAlignment: "RIGHT", verticalAlignment: "MIDDLE" }
      }] }],
      fields: "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)"
    } });
  }

  /** PINTOR: Título de Sección */
  function appendSectionTitleRequests_(requests, sheetId, widget, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;

    requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, mergeType: "MERGE_ALL" } });
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0, columnIndex: c0 },
      rows: [{ values: [{
        userEnteredValue: { stringValue: widget.title },
        userEnteredFormat: { textFormat: { bold: true, foregroundColor: hexColor("#444444"), fontSize: 11 }, verticalAlignment: "BOTTOM" }
      }] }],
      fields: "userEnteredValue,userEnteredFormat(textFormat,verticalAlignment)"
    } });
    requests.push({ updateBorders: {
      range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
      bottom: { style: "SOLID", width: 1, color: hexColor("#cccccc") }
    } });
  }


  /** PINTOR: Tarjetas de Métricas (KPI Cards) */
  function appendKpiCardRequests_(requests, sheetId, widget, dashboardSheet, conditionalRules, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;

    const engineMetrics = Engine.metrics;
    const engineIndex = engineMetrics.findIndex(m => m.id === widget.metricId);

    if (engineIndex === -1) return;

    requests.push({ repeatCell: { range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: { backgroundColor: hexColor("#ffffff") } }, fields: "userEnteredFormat.backgroundColor" } });
    requests.push({ updateBorders: {
      range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 },
      top: { style: "SOLID", width: 1, color: hexColor("#e0e0e0") }, bottom: { style: "SOLID", width: 1, color: hexColor("#e0e0e0") },
      left: { style: "SOLID", width: 1, color: hexColor("#e0e0e0") }, right: { style: "SOLID", width: 1, color: hexColor("#e0e0e0") }
    } });

    requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0, endRowIndex: r0 + 1, startColumnIndex: c0, endColumnIndex: c1 }, mergeType: "MERGE_ALL" } });
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0, columnIndex: c0 },
      rows: [{ values: [{
        userEnteredValue: { stringValue: engineMetrics[engineIndex].label },
        note: widget.note || "",
        userEnteredFormat: { textFormat: { bold: true, foregroundColor: hexColor("#666666"), fontSize: 9 }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE" }
      }] }],
      fields: "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment),note"
    } });

    requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, mergeType: "MERGE_ALL" } });
    const metricFormat = engineMetrics[engineIndex].format;
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0 + 1, columnIndex: c0 },
      rows: [{ values: [{
        userEnteredValue: { formulaValue: `=${widget.metricId}` },
        userEnteredFormat: { numberFormat: getSettingNumberFormat_(metricFormat), textFormat: { bold: true, foregroundColor: hexColor("#1f4e78"), fontSize: 20 }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE" }
      }] }],
      fields: "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)"
    } });

    const getSettingFn = SettingsReader.get;
    const dangerThreshold = resolveKpiThreshold_(getSettingFn, widget, "dangerThreshold");
    const threshold = resolveKpiThreshold_(getSettingFn, widget, "threshold");
    if (threshold === undefined || !dashboardSheet || !conditionalRules) return;

    const range = dashboardSheet.getRange(r0 + 2, c0 + 1, widget.height - 1, widget.width);
    const trafficLight = Styles.dashboard.trafficLight;
    const dangerLimit = dangerThreshold === undefined ? threshold : dangerThreshold;

    if (widget.invertColorLogic) {
      // Semántica invertida: valores más BAJOS son mejores (ej. morosidad, deuda vencida).
      conditionalRules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(dangerLimit).setBackground(trafficLight.danger.background).setFontColor(trafficLight.danger.foreground).setRanges([range]).build());
      if (threshold < dangerLimit) {
        conditionalRules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberBetween(threshold, dangerLimit).setBackground(trafficLight.warning.background).setFontColor(trafficLight.warning.foreground).setRanges([range]).build());
      }
      conditionalRules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberLessThanOrEqualTo(threshold).setBackground(trafficLight.success.background).setFontColor(trafficLight.success.foreground).setRanges([range]).build());
    } else {
      conditionalRules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(dangerLimit).setBackground(trafficLight.danger.background).setFontColor(trafficLight.danger.foreground).setRanges([range]).build());
      if (dangerLimit < threshold) {
        conditionalRules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberBetween(dangerLimit, threshold).setBackground(trafficLight.warning.background).setFontColor(trafficLight.warning.foreground).setRanges([range]).build());
      }
      conditionalRules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThanOrEqualTo(threshold).setBackground(trafficLight.success.background).setFontColor(trafficLight.success.foreground).setRanges([range]).build());
    }
  }

  function getDashboardDataListRows_(ss, widget, getSysSheetFn) {
    const sourceDefinition = getSysSheetFn(widget.sourceSheetKey);
    const sourceSheet = ss.getSheetByName(sourceDefinition.name);
    if (!sourceSheet || sourceSheet.getLastRow() < 3) return [];

    const rows = sourceSheet.getRange(3, 1, sourceSheet.getLastRow() - 2, 14).getValues();
    return rows;
  }

  function selectDashboardDataListRows_(rows, mode, today) {
    return rows
      .filter(row => row[9] === "NO" && row[8] instanceof Date)
      .filter(row => mode !== "overdue" || row[8] < today)
      .sort((left, right) => left[8].getTime() - right[8].getTime())
      .slice(0, 5)
      .map(row => [row[1], row[10], row[8], row[6]]);
  }

  function appendDataListRequests_(requests, sheetId, widget, rows, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;
    const columns = widget.columns || [2, 4, 3, 3];
    const headers = ["Referencia", "Tercero", "Vencimiento", "Importe Total"];
    const headerStyle = Styles.headers.data;
    const cellStyle = Styles.cells.label;
    let columnStart = c0;

    if (widget.rightDivider) {
      requests.push({ updateBorders: { range: { sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, right: { style: "SOLID", width: 1, color: hexColor(Styles.dashboard.dataList.divider) } } });
    }

    requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0, endRowIndex: r0 + 1, startColumnIndex: c0, endColumnIndex: c1 }, mergeType: "MERGE_ALL" } });
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0, columnIndex: c0 },
      rows: [{ values: [{ userEnteredValue: { stringValue: widget.title }, userEnteredFormat: { backgroundColor: hexColor(headerStyle.background), textFormat: { foregroundColor: hexColor(headerStyle.foreground), bold: headerStyle.weight === "bold" }, horizontalAlignment: "LEFT", verticalAlignment: "MIDDLE" } }] }],
      fields: "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
    } });

    columns.forEach((width, index) => {
      requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r0 + 2, startColumnIndex: columnStart, endColumnIndex: columnStart + width }, mergeType: "MERGE_ALL" } });
      requests.push({ updateCells: {
        start: { sheetId, rowIndex: r0 + 1, columnIndex: columnStart },
        rows: [{ values: [{ userEnteredValue: { stringValue: headers[index] }, userEnteredFormat: { backgroundColor: hexColor(headerStyle.background), textFormat: { foregroundColor: hexColor(headerStyle.foreground), bold: headerStyle.weight === "bold" }, horizontalAlignment: index === 3 ? "RIGHT" : "LEFT" } }] }],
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

        requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0 + 2 + rowOffset, endRowIndex: r0 + 3 + rowOffset, startColumnIndex: columnStart, endColumnIndex: columnStart + width }, mergeType: "MERGE_ALL" } });
        requests.push({ updateCells: {
          start: { sheetId, rowIndex: r0 + 2 + rowOffset, columnIndex: columnStart },
          rows: [{ values: [{
            userEnteredValue,
            userEnteredFormat: {
              backgroundColor: hexColor(cellStyle.background),
              textFormat: { foregroundColor: hexColor(cellStyle.foreground), bold: cellStyle.weight === "bold", italic: cellStyle.italic === true },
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


  /** PINTOR: Matriz de Cashflow (Grid de Meses). */
  function appendMatrixGridRequests_(requests, sheetId, widget, ss, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const totalMonths = widget.timeAxis.pastMonths + 1 + widget.timeAxis.futureMonths;
    const labelWidth = widget.labelWidth || 4;
    const colWidth = Math.floor((widget.width - labelWidth) / totalMonths);

    let matrizDatos = [];
    const matrizSheet = ss.getSheetByName("Matriz_Cashflow");
    if (matrizSheet) matrizDatos = matrizSheet.getDataRange().getValues();

    requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0, endRowIndex: r0 + 1, startColumnIndex: c0, endColumnIndex: c0 + widget.width }, mergeType: "MERGE_ALL" } });
    requests.push({ updateCells: {
      start: { sheetId, rowIndex: r0, columnIndex: c0 },
      rows: [{ values: [{
        userEnteredValue: { stringValue: widget.title },
        userEnteredFormat: { backgroundColor: hexColor(Styles.dashboard.matrixGrid.headerBg), textFormat: { foregroundColor: hexColor(Styles.dashboard.matrixGrid.headerText), bold: true, fontSize: 10 }, verticalAlignment: "MIDDLE", padding: { left: 10 } }
      }] }],
      fields: "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,verticalAlignment,padding)"
    } });

    let currentCursor = c0 + labelWidth;
    const baseDate = new Date();
    baseDate.setDate(1);
    baseDate.setMonth(baseDate.getMonth() - widget.timeAxis.pastMonths);

    const SPANISH_MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

    for (let i = 0; i < totalMonths; i++) {
      const isCurrentMonth = (i === widget.timeAxis.pastMonths);
      const monthLabel = SPANISH_MONTHS[baseDate.getMonth()];

      requests.push({ mergeCells: { range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r0 + 2, startColumnIndex: currentCursor, endColumnIndex: currentCursor + colWidth }, mergeType: "MERGE_ALL" } });
      requests.push({ updateCells: {
        start: { sheetId, rowIndex: r0 + 1, columnIndex: currentCursor },
        rows: [{ values: [{
          userEnteredValue: { stringValue: monthLabel.toUpperCase() },
          userEnteredFormat: { backgroundColor: hexColor(isCurrentMonth ? Styles.dashboard.matrixGrid.currentMonthBg : Styles.dashboard.matrixGrid.defaultMonthBg), textFormat: { bold: true, fontSize: 9 }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE" }
        }] }],
        fields: "userEnteredValue,userEnteredFormat"
      } });

      if (isCurrentMonth) {
        requests.push({ updateBorders: {
          range: { sheetId, startRowIndex: r0 + 1, endRowIndex: r0 + 2 + widget.rows.length, startColumnIndex: currentCursor, endColumnIndex: currentCursor + colWidth },
          left: { style: "SOLID_MEDIUM", color: hexColor(Styles.dashboard.matrixGrid.highlightBorder) },
          right: { style: "SOLID_MEDIUM", color: hexColor(Styles.dashboard.matrixGrid.highlightBorder) }
        } });
      }

      baseDate.setMonth(baseDate.getMonth() + 1);
      currentCursor += colWidth;
    }

    widget.rows.forEach((rowDef, index) => {
      const rowIdx = r0 + 2 + index;

      requests.push({ mergeCells: { range: { sheetId, startRowIndex: rowIdx, endRowIndex: rowIdx + 1, startColumnIndex: c0, endColumnIndex: c0 + labelWidth }, mergeType: "MERGE_ALL" } });
      requests.push({ updateCells: {
        start: { sheetId, rowIndex: rowIdx, columnIndex: c0 },
        rows: [{ values: [{
          userEnteredValue: { stringValue: rowDef.label },
          userEnteredFormat: { textFormat: { bold: rowDef.isSum === true, fontSize: 9 }, horizontalAlignment: "LEFT", verticalAlignment: "MIDDLE", padding: { left: 10 } }
        }] }],
        fields: "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment,padding)"
      } });

      let filaDatos = [];
      if (matrizDatos.length > 0 && rowDef.sourceId) {
        const foundRow = matrizDatos.find(r => r[0] === rowDef.sourceId);
        if (foundRow) filaDatos = foundRow.slice(1);
      }

      currentCursor = c0 + labelWidth;
      for (let i = 0; i < totalMonths; i++) {
        const valorMes = filaDatos[i] || "";

        requests.push({ mergeCells: { range: { sheetId, startRowIndex: rowIdx, endRowIndex: rowIdx + 1, startColumnIndex: currentCursor, endColumnIndex: currentCursor + colWidth }, mergeType: "MERGE_ALL" } });
        requests.push({ updateCells: {
          start: { sheetId, rowIndex: rowIdx, columnIndex: currentCursor },
          rows: [{ values: [{
            userEnteredValue: typeof valorMes === "number" ? { numberValue: valorMes } : { stringValue: String(valorMes) },
            userEnteredFormat: {
              numberFormat: typeof valorMes === "number" ? getSettingNumberFormat_("currency") : undefined,
              textFormat: { bold: rowDef.isSum === true, fontSize: 9 },
              horizontalAlignment: "RIGHT",
              verticalAlignment: "MIDDLE"
            }
          }] }],
          fields: "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)"
        } });
        currentCursor += colWidth;
      }

      if (rowDef.divider) {
        requests.push({ updateBorders: {
          range: { sheetId, startRowIndex: rowIdx, endRowIndex: rowIdx + 1, startColumnIndex: c0, endColumnIndex: c0 + widget.width },
          bottom: { style: "SOLID", color: hexColor(Styles.dashboard.matrixGrid.rowDivider) }
        } });
      }
    });
  }

  // Revelamos únicamente el contrato público del Dashboard
  return Object.freeze({
    refreshDashboard
  });
})();

/** Puente global: Google Sheets requiere que los handlers de menú vivan en el ámbito global. */
function refreshDashboard() { return DashboardCore.refreshDashboard(); }