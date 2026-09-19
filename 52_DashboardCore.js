/**
 * ============================================================================
 * 52_DashboardCore.js
 * Nivel: Capa de Presentación (UI / Orquestador Visual)
 * Responsabilidad: "Frontend" del sistema. Lee el diseño (Layout), limpia el lienzo
 * y delega el dibujo a los pintores (Painters) específicos.
 * Patrón: Namespace (IIFE) para aislar los pintores y utilidades del ámbito global.
 * ============================================================================
 */

const DashboardCore = (function () {
  let activeCurrencySymbol_ = null;

  // Nota: la implementación canónica vive en SheetUtils (15_SheetUtils.js) para evitar duplicación.
  function getSettingNumberFormat_(format, currencySymbol) {
    return SheetUtils.getSettingNumberFormat(
      format,
      currencySymbol || activeCurrencySymbol_,
    );
  }

  function localizeFormula_(formula, locale) {
    return SheetUtils.localizeFormula(formula, locale);
  }

  /** Resuelve el valor de un umbral de KPI: o bien un ajuste dinámico (Key) o un literal fijo (Value). */
  function resolveKpiThreshold_(getSettingFn, widget, prefix) {
    if (widget[`${prefix}Key`]) return getSettingFn(widget[`${prefix}Key`]);
    return widget[`${prefix}Value`];
  }

  /** Resuelve el nº total de columnas del Dashboard desde Ajustes (acotado a 16-40; CONFIG.defaults.dashboardColumns por defecto). */
  function resolveDashboardTotalColumns_() {
    const defaultCols =
      (typeof CONFIG !== "undefined" &&
        CONFIG.defaults &&
        CONFIG.defaults.dashboardColumns) ||
      26;
    const raw = Number(SettingsReader.get("dashboard_columns", defaultCols));
    if (!Number.isFinite(raw) || raw <= 0) return defaultCols;
    return Math.max(16, Math.min(40, Math.round(raw)));
  }

  /**
   * PÚBLICA: Función principal que redibuja todo el Dashboard.
   * Es un proceso "Stateless" (Sin Estado): borra todo y lo vuelve a pintar.
   */
  function refreshDashboard(optSs) {
    const invCache = SettingsReader.invalidateCache;
    const getSysSheet = SystemDefinitions.getSystemSheetByKey;
    const hexColor = SheetUtils.hexToColor;
    const getLayout = DashboardLayout.calculateLayout;

    const widgetsDef = DashboardLayout.widgets;
    const widgetTypes = DashboardLayout.types;

    // Obtener libro activo sin reconciliar ni tocar ninguna otra hoja
    let ss = optSs || SpreadsheetApp.getActiveSpreadsheet();
    invCache();

    // --------------------------------------------------------------------------
    // REUTILIZACIÓN IN-PLACE: Reutilizar la hoja Dashboard existente sin destruir su sheetId
    // Evita dejar IDs residuales obsoletos o desincronizar la pestaña activa del usuario
    // --------------------------------------------------------------------------
    const dashboardSheetName = SystemCatalog.getSheetName(
      SystemCatalog.SHEET_KEYS.DASHBOARD,
    );
    let dashboard = ss ? ss.getSheetByName(dashboardSheetName) : null;
    if (
      !dashboard &&
      ss &&
      typeof SpreadsheetApp !== "undefined" &&
      SpreadsheetApp.openById
    ) {
      try {
        const freshSs = SpreadsheetApp.openById(ss.getId());
        dashboard = freshSs ? freshSs.getSheetByName(dashboardSheetName) : null;
        if (dashboard) ss = freshSs;
      } catch (e) {}
    }

    if (!dashboard) {
      dashboard = ss.insertSheet(dashboardSheetName, 1);
    } else {
      // TEARDOWN PREVIO: Limpieza defensiva del lienzo del Dashboard antes de repintar.
      // Se utiliza try-catch para absorber excepciones no críticas (ej: permisos insuficientes de edición,
      // protecciones de dominio en entornos multiusuario o inexistencia de rangos agrupados),
      // garantizando que el proceso de renderizado del panel financiero nunca se bloquee.
      try {
        dashboard
          .getProtections(SpreadsheetApp.ProtectionType.SHEET)
          .forEach((p) => p.remove());
        dashboard
          .getProtections(SpreadsheetApp.ProtectionType.RANGE)
          .forEach((p) => p.remove());
        dashboard.getCharts().forEach((c) => dashboard.removeChart(c));
        dashboard.getBandings().forEach((b) => b.remove());
        dashboard.setConditionalFormatRules([]);
        dashboard
          .getRange(1, 1, dashboard.getMaxRows(), dashboard.getMaxColumns())
          .breakApart();
      } catch (ignored) {
        // Excepción de limpieza absorbida deliberadamente para asegurar la resiliencia visual del Dashboard.
      }
    }

    try {
      if (Styles && Styles.tabColors && Styles.tabColors.dashboard) {
        dashboard.setTabColor(Styles.tabColors.dashboard);
      }
    } catch (ignored) {
      // No bloqueante: la asignación del color de pestaña puede fallar en entornos headless o sin soporte de UI.
    }

    const sheetId = dashboard.getSheetId();
    const totalColumns = resolveDashboardTotalColumns_();
    const settings = SettingsReader.getAll(ss);
    activeCurrencySymbol_ = settings.currency_symbol || null;
    const layout = getLayout(
      widgetsDef,
      DashboardLayout.buildLayoutConfig(totalColumns),
      settings,
    );

    // Ajuste dimensional estricto a la cuadrícula del layout
    const currentCols = dashboard.getMaxColumns();
    if (currentCols < totalColumns) {
      dashboard.insertColumnsAfter(currentCols, totalColumns - currentCols);
    } else if (currentCols > totalColumns) {
      dashboard.deleteColumns(totalColumns + 1, currentCols - totalColumns);
    }

    const requiredRows = layout.reduce(
      (max, widget) => Math.max(max, widget.row + widget.height + 1),
      40,
    );
    const currentRows = dashboard.getMaxRows();
    if (currentRows < requiredRows) {
      dashboard.insertRowsAfter(currentRows, requiredRows - currentRows);
    } else if (currentRows > requiredRows) {
      dashboard.deleteRows(requiredRows + 1, currentRows - requiredRows);
    }

    const maxRows = dashboard.getMaxRows();
    const requests = [];

    const lastSync = getLastSuccessfulSync_(ss, getSysSheet);
    const lastSyncFormula = buildLastSyncFormula_(
      ss,
      lastSync,
      ss.getSpreadsheetLocale(),
      getSysSheet,
    );

    // --------------------------------------------------------------------------
    // 1. LIMPIEZA Y AUTOCURACIÓN DEL LIENZO (El Borrador)
    // --------------------------------------------------------------------------
    requests.push({
      updateSheetProperties: {
        properties: { sheetId, gridProperties: { hideGridlines: true } },
        fields: "gridProperties.hideGridlines",
      },
    });
    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: 1 },
        properties: { pixelSize: Styles.canvas.marginWidth },
        fields: "pixelSize",
      },
    });
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: 1,
          endIndex: totalColumns - 1,
        },
        properties: { pixelSize: Styles.canvas.gridWidth },
        fields: "pixelSize",
      },
    });
    requests.push({
      updateDimensionProperties: {
        range: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: totalColumns - 1,
          endIndex: totalColumns,
        },
        properties: { pixelSize: Styles.canvas.marginWidth },
        fields: "pixelSize",
      },
    });
    requests.push({
      unmergeCells: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: maxRows,
          startColumnIndex: 0,
          endColumnIndex: totalColumns,
        },
      },
    });
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: maxRows,
          startColumnIndex: 0,
          endColumnIndex: totalColumns,
        },
        cell: {
          note: "",
          userEnteredFormat: {
            backgroundColor: hexColor(Styles.canvas.background),
          },
        },
        fields: "userEnteredValue,userEnteredFormat,dataValidation,note",
      },
    });

    // --------------------------------------------------------------------------
    // 2. ORQUESTACIÓN DE PINTORES (El Enrutador)
    // --------------------------------------------------------------------------
    const conditionalRules = [];
    const memoryCache = {}; // Diccionario para no repetir descargas de BD
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Mapa de despacho: añadir un widget nuevo solo requiere una entrada aquí, sin tocar el resto.
    const widgetHandlers = {
      [widgetTypes.LAST_SYNC]: (widget) =>
        appendLastSyncRequests_(
          requests,
          sheetId,
          widget,
          lastSyncFormula,
          hexColor,
        ),
      [widgetTypes.SECTION_TITLE]: (widget) =>
        appendSectionTitleRequests_(requests, sheetId, widget, hexColor),
      [widgetTypes.KPI_CARD]: (widget) =>
        appendKpiCardRequests_(
          requests,
          sheetId,
          widget,
          dashboard,
          conditionalRules,
          hexColor,
        ),
      [widgetTypes.KPI_COMPARE]: (widget) =>
        appendKpiCompareRequests_(
          requests,
          sheetId,
          widget,
          dashboard,
          conditionalRules,
          hexColor,
        ),
      [widgetTypes.METRIC_LIST]: (widget) =>
        appendMetricListRequests_(requests, sheetId, widget, hexColor),
      [widgetTypes.MATRIX_GRID]: (widget) =>
        appendMatrixGridRequests_(requests, sheetId, widget, ss, hexColor),
      [widgetTypes.DATA_LIST]: (widget) => {
        if (!memoryCache[widget.sourceSheetKey]) {
          memoryCache[widget.sourceSheetKey] = getDashboardDataListRows_(
            ss,
            widget,
            getSysSheet,
          );
        }
        const filteredRows = selectDashboardDataListRows_(
          memoryCache[widget.sourceSheetKey],
          widget.mode,
          today,
        );
        appendDataListRequests_(
          requests,
          sheetId,
          widget,
          filteredRows,
          hexColor,
        );
      },
      [widgetTypes.PAYMENT_FORECAST]: (widget) => {
        // Fusiona los pendientes de varias hojas (Compras + Gastos) y los agrupa por día de vencimiento
        const mergedRows = (widget.sourceSheetKeys || []).reduce(
          (allRows, sheetKey) => {
            if (!memoryCache[sheetKey]) {
              memoryCache[sheetKey] = getDashboardDataListRows_(
                ss,
                { sourceSheetKey: sheetKey },
                getSysSheet,
              );
            }
            return allRows.concat(memoryCache[sheetKey]);
          },
          [],
        );
        appendDataListRequests_(
          requests,
          sheetId,
          widget,
          selectUpcomingPaymentGroups_(mergedRows, today),
          hexColor,
        );
      },
    };

    layout.forEach((widget) => {
      const handler = widgetHandlers[widget.type];
      if (handler) handler(widget);
    });

    // --------------------------------------------------------------------------
    // 3. INYECCIÓN ATÓMICA Y FORMATOS (Render Final)
    // --------------------------------------------------------------------------
    if (requests.length > 0)
      Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
    if (conditionalRules.length > 0)
      dashboard.setConditionalFormatRules(conditionalRules);

    try {
      ss.setActiveSheet(dashboard);
    } catch (ignored) {}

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
      if (
        result !== "OK" ||
        typeof action !== "string" ||
        !action.startsWith("Sincronización")
      )
        continue;
      const userMatch = String(details || "").match(
        /\|\s*Usuari[oa]:\s*([^|\]\r\n]+)/,
      );
      return {
        row: startRow + index,
        timestamp,
        user: userMatch ? userMatch[1].trim() : "Sistema",
      };
    }
    return null;
  }

  function buildLastSyncFormula_(ss, lastSync, locale, getSysSheetFn) {
    // Si la hoja Cálculos dispone del rango con nombre reactivo ULTIMA_SYNC_TEXTO, lo usamos directamente (reactividad 100%)
    try {
      if (ss && ss.getRangeByName("ULTIMA_SYNC_TEXTO")) {
        return "=ULTIMA_SYNC_TEXTO";
      }
    } catch (e) {}

    if (!lastSync) return '="Sin sincronizaciones exitosas registradas"';
    const logName = getSysSheetFn("log").name;
    const formula = `="Última sincronización: "&TEXT('${logName}'!A${lastSync.row}, "dd/MM/yyyy HH:mm")&" · "&IFERROR(REGEXEXTRACT('${logName}'!F${lastSync.row}, "\\|\\s*Usuari[oa]:\\s*([^|\\]]+)"), "Sistema")`;
    return localizeFormula_(formula, locale);
  }

  /** PINTOR: Indicador de Última Sincronización (Cabecera) */
  function appendLastSyncRequests_(
    requests,
    sheetId,
    widget,
    formula,
    hexColor,
  ) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const c1 = c0 + widget.width;
    const style = Styles.dashboard.lastSync;

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r0 + widget.height,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { formulaValue: formula },
                userEnteredFormat: {
                  textFormat: {
                    foregroundColor: hexColor(style.foreground),
                    fontSize: style.size,
                  },
                  horizontalAlignment: "RIGHT",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)",
      },
    });
  }

  /** PINTOR: Título de Sección */
  function appendSectionTitleRequests_(requests, sheetId, widget, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;

    const sectionStyle =
      typeof Styles.dashboard.getSectionStyle === "function"
        ? Styles.dashboard.getSectionStyle(widget.sectionId || widget.title)
        : (Styles.dashboard.sections && Styles.dashboard.sections.default) || {
            bg: Styles.palette.brand.primaryLight,
            text: Styles.palette.brand.primaryDark,
            accent: Styles.palette.brand.primary,
            border: Styles.palette.neutral.border,
          };

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { stringValue: widget.title },
                userEnteredFormat: {
                  backgroundColor: hexColor(sectionStyle.bg),
                  textFormat: {
                    bold: true,
                    foregroundColor: hexColor(sectionStyle.text),
                    fontSize: Styles.fonts.sizes.section,
                  },
                  horizontalAlignment: "LEFT",
                  verticalAlignment: "MIDDLE",
                  padding: { left: 10 },
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,padding)",
      },
    });
    requests.push({
      updateBorders: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        top: {
          style: "SOLID",
          width: 1,
          color: hexColor(sectionStyle.border || Styles.palette.neutral.border),
        },
        bottom: {
          style: "SOLID_MEDIUM",
          width: 2,
          color: hexColor(sectionStyle.accent),
        },
      },
    });
  }

  /** PINTOR: Tarjetas de Métricas (KPI Cards) */
  function appendKpiCardRequests_(
    requests,
    sheetId,
    widget,
    dashboardSheet,
    conditionalRules,
    hexColor,
  ) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;

    const engineMetrics = Engine.metrics;
    const engineIndex = engineMetrics.findIndex(
      (m) => m.id === widget.metricId,
    );

    if (engineIndex === -1) return;

    const card = Styles.dashboard.kpiCard;
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        cell: {
          userEnteredFormat: { backgroundColor: hexColor(card.background) },
        },
        fields: "userEnteredFormat.backgroundColor",
      },
    });
    requests.push({
      updateBorders: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        top: { style: "SOLID", width: 1, color: hexColor(card.border) },
        bottom: { style: "SOLID", width: 1, color: hexColor(card.border) },
        left: { style: "SOLID", width: 1, color: hexColor(card.border) },
        right: { style: "SOLID", width: 1, color: hexColor(card.border) },
      },
    });

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r0 + 1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: {
                  stringValue: widget.title || engineMetrics[engineIndex].label,
                },
                note: widget.note || "",
                userEnteredFormat: {
                  textFormat: {
                    bold: true,
                    foregroundColor: hexColor(card.titleText),
                    fontSize: Styles.fonts.sizes.small,
                  },
                  horizontalAlignment: "CENTER",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment),note",
      },
    });

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0 + 1,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    const metricFormat = engineMetrics[engineIndex].format;
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0 + 1, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { formulaValue: `=${widget.metricId}` },
                userEnteredFormat: {
                  numberFormat: getSettingNumberFormat_(metricFormat),
                  textFormat: {
                    bold: true,
                    foregroundColor: hexColor(card.valueText),
                    fontSize: Styles.fonts.sizes.hero,
                  },
                  horizontalAlignment: "CENTER",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)",
      },
    });

    appendKpiTrafficLightRules_(
      widget,
      dashboardSheet,
      conditionalRules,
      widget.row + 1,
      widget.height - 1,
    );
  }

  /** Aplica las reglas de semáforo (verde/ámbar/rojo) sobre el área de valor de un KPI. */
  function appendKpiTrafficLightRules_(
    widget,
    dashboardSheet,
    conditionalRules,
    valueRowStart,
    valueRowCount,
  ) {
    const getSettingFn = SettingsReader.get;
    const dangerThreshold = resolveKpiThreshold_(
      getSettingFn,
      widget,
      "dangerThreshold",
    );
    const threshold = resolveKpiThreshold_(getSettingFn, widget, "threshold");
    if (
      threshold === undefined ||
      !dashboardSheet ||
      !conditionalRules ||
      valueRowCount < 1
    )
      return;

    const range = dashboardSheet.getRange(
      valueRowStart,
      widget.col,
      valueRowCount,
      widget.width,
    );
    const trafficLight = Styles.dashboard.trafficLight;
    const dangerLimit =
      dangerThreshold === undefined ? threshold : dangerThreshold;

    if (widget.invertColorLogic) {
      // Semántica invertida: valores más BAJOS son mejores (ej. morosidad, deuda vencida).
      conditionalRules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenNumberGreaterThan(dangerLimit)
          .setBackground(trafficLight.danger.background)
          .setFontColor(trafficLight.danger.foreground)
          .setRanges([range])
          .build(),
      );
      if (threshold < dangerLimit) {
        conditionalRules.push(
          SpreadsheetApp.newConditionalFormatRule()
            .whenNumberBetween(threshold, dangerLimit)
            .setBackground(trafficLight.warning.background)
            .setFontColor(trafficLight.warning.foreground)
            .setRanges([range])
            .build(),
        );
      }
      conditionalRules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenNumberLessThanOrEqualTo(threshold)
          .setBackground(trafficLight.success.background)
          .setFontColor(trafficLight.success.foreground)
          .setRanges([range])
          .build(),
      );
    } else {
      conditionalRules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenNumberLessThan(dangerLimit)
          .setBackground(trafficLight.danger.background)
          .setFontColor(trafficLight.danger.foreground)
          .setRanges([range])
          .build(),
      );
      if (dangerLimit < threshold) {
        conditionalRules.push(
          SpreadsheetApp.newConditionalFormatRule()
            .whenNumberBetween(dangerLimit, threshold)
            .setBackground(trafficLight.warning.background)
            .setFontColor(trafficLight.warning.foreground)
            .setRanges([range])
            .build(),
        );
      }
      conditionalRules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenNumberGreaterThanOrEqualTo(threshold)
          .setBackground(trafficLight.success.background)
          .setFontColor(trafficLight.success.foreground)
          .setRanges([range])
          .build(),
      );
    }
  }

  /**
   * PINTOR: Tarjeta KPI Comparativa.
   * Muestra 2 (o más) métricas componentes en pequeño y el resultado en grande debajo.
   * Estructura vertical: título (1 fila) + etiquetas (1 fila) + valores componentes (1 fila) + resultado (filas restantes).
   */
  function appendKpiCompareRequests_(
    requests,
    sheetId,
    widget,
    dashboardSheet,
    conditionalRules,
    hexColor,
  ) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;
    const components = widget.components || [];
    if (components.length < 2 || widget.height < 5) return;

    const resultMetric = widget.metricId
      ? Engine.getById(widget.metricId)
      : undefined;
    if (widget.metricId && !resultMetric) return;
    const card = Styles.dashboard.kpiCard;

    // Lienzo de la tarjeta (fondo blanco + borde, como las KPI Cards)
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        cell: {
          userEnteredFormat: { backgroundColor: hexColor(card.background) },
        },
        fields: "userEnteredFormat.backgroundColor",
      },
    });
    requests.push({
      updateBorders: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        top: { style: "SOLID", width: 1, color: hexColor(card.border) },
        bottom: { style: "SOLID", width: 1, color: hexColor(card.border) },
        left: { style: "SOLID", width: 1, color: hexColor(card.border) },
        right: { style: "SOLID", width: 1, color: hexColor(card.border) },
      },
    });

    const sectionStyle =
      typeof Styles.dashboard.getSectionStyle === "function"
        ? Styles.dashboard.getSectionStyle(widget.section)
        : (Styles.dashboard.sections && Styles.dashboard.sections.default) || {
            bg: Styles.palette.brand.primaryLight,
            text: Styles.palette.brand.primaryDark,
            border: Styles.palette.neutral.border,
          };

    // Título (usa el label del Engine del resultado, salvo override en el catálogo) con cabecera integrada de tarjeta
    const title = widget.title || (resultMetric ? resultMetric.label : "");
    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r0 + 1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { stringValue: title },
                note: widget.note || "",
                userEnteredFormat: {
                  backgroundColor: hexColor(sectionStyle.bg),
                  textFormat: {
                    bold: true,
                    foregroundColor: hexColor(sectionStyle.text),
                    fontSize: Styles.fonts.sizes.small,
                  },
                  horizontalAlignment: "CENTER",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment),note",
      },
    });
    requests.push({
      updateBorders: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r0 + 1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        bottom: {
          style: "SOLID",
          width: 1,
          color: hexColor(sectionStyle.border || Styles.palette.neutral.border),
        },
      },
    });

    // Componentes: etiqueta (fila 2) y valor pequeño (fila 3), repartidos a lo ancho
    const componentWidth = Math.floor(widget.width / components.length);
    components.forEach((component, index) => {
      const metric = Engine.getById(component.metricId);
      if (!metric) return;
      const startCol = c0 + index * componentWidth;
      const endCol =
        index === components.length - 1 ? c1 : startCol + componentWidth;

      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: r0 + 1,
            endRowIndex: r0 + 2,
            startColumnIndex: startCol,
            endColumnIndex: endCol,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex: r0 + 1, columnIndex: startCol },
          rows: [
            {
              values: [
                {
                  userEnteredValue: {
                    stringValue: component.label || metric.label,
                  },
                  note: component.note || "",
                  userEnteredFormat: {
                    textFormat: {
                      foregroundColor: hexColor(
                        Styles.palette.neutral.lightText,
                      ),
                      fontSize: Styles.fonts.sizes.micro,
                    },
                    horizontalAlignment: "CENTER",
                    verticalAlignment: "BOTTOM",
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment),note",
        },
      });

      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: r0 + 2,
            endRowIndex: r0 + 3,
            startColumnIndex: startCol,
            endColumnIndex: endCol,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex: r0 + 2, columnIndex: startCol },
          rows: [
            {
              values: [
                {
                  userEnteredValue: { formulaValue: `=${component.metricId}` },
                  userEnteredFormat: {
                    numberFormat: getSettingNumberFormat_(metric.format),
                    textFormat: {
                      bold: true,
                      foregroundColor: hexColor(card.titleText),
                      fontSize: Styles.fonts.sizes.body,
                    },
                    horizontalAlignment: "CENTER",
                    verticalAlignment: "TOP",
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)",
        },
      });
    });

    // Resultado destacado (filas restantes): métrica del Engine o resta directa de los dos primeros componentes
    const resultFormula = widget.metricId
      ? `=${widget.metricId}`
      : `=${components[0].metricId} - ${components[1].metricId}`;
    const resultFormat = resultMetric
      ? resultMetric.format
      : widget.format || "currency";

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0 + 3,
          endRowIndex: r1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0 + 3, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { formulaValue: resultFormula },
                userEnteredFormat: {
                  numberFormat: getSettingNumberFormat_(resultFormat),
                  textFormat: {
                    bold: true,
                    foregroundColor: hexColor(card.valueText),
                    fontSize: Styles.fonts.sizes.hero,
                  },
                  horizontalAlignment: "CENTER",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)",
      },
    });

    appendKpiTrafficLightRules_(
      widget,
      dashboardSheet,
      conditionalRules,
      widget.row + 3,
      widget.height - 3,
    );
  }

  function getDashboardDataListRows_(ss, widget, getSysSheetFn) {
    const sourceDefinition = getSysSheetFn(widget.sourceSheetKey);
    const sourceSheet = ss.getSheetByName(sourceDefinition.name);
    if (!sourceSheet || sourceSheet.getLastRow() < 2) return [];

    const rows = sourceSheet
      .getRange(2, 1, sourceSheet.getLastRow() - 1, 14)
      .getValues();
    return rows;
  }

  function getDataColIndices_() {
    const headers =
      typeof SystemDefinitions !== "undefined" &&
      typeof SystemDefinitions.getSystemDataHeaders === "function"
        ? SystemDefinitions.getSystemDataHeaders()
        : [];
    const getIndex = (name, fallback) => {
      const idx = headers.indexOf(name);
      return idx !== -1 ? idx : fallback;
    };
    return {
      REFERENCIA: getIndex("Referencia", 1),
      TOTAL: getIndex("Total", 6),
      VENCIMIENTO: getIndex("Vencimiento", 8),
      PAGADO: getIndex("Pagado", 9),
      TERCERO: getIndex("Tercero", 10),
    };
  }

  function selectDashboardDataListRows_(rows, mode, today) {
    const cols = getDataColIndices_();
    return rows
      .filter(
        (row) =>
          row[cols.PAGADO] === "NO" && row[cols.VENCIMIENTO] instanceof Date,
      )
      .filter((row) => mode !== "overdue" || row[cols.VENCIMIENTO] < today)
      .sort(
        (left, right) =>
          left[cols.VENCIMIENTO].getTime() - right[cols.VENCIMIENTO].getTime(),
      )
      .slice(0, 5)
      .map((row) => [
        row[cols.REFERENCIA],
        row[cols.TERCERO],
        row[cols.VENCIMIENTO],
        row[cols.TOTAL],
      ]);
  }

  /**
   * Agrupa los pagos pendientes por fecha de vencimiento futura (incluida hoy).
   * Devuelve hasta 5 grupos: [fecha, nº de recibos, proveedores del día, importe total del día].
   */
  function selectUpcomingPaymentGroups_(rows, today) {
    const cols = getDataColIndices_();
    const groups = {};

    rows
      .filter(
        (row) =>
          row[cols.PAGADO] === "NO" &&
          row[cols.VENCIMIENTO] instanceof Date &&
          row[cols.VENCIMIENTO] >= today,
      )
      .forEach((row) => {
        const key = row[cols.VENCIMIENTO].getTime();
        if (!groups[key])
          groups[key] = {
            date: row[cols.VENCIMIENTO],
            receipts: 0,
            total: 0,
            providers: {},
          };
        groups[key].receipts += 1;
        groups[key].total += Number(row[cols.TOTAL]) || 0;
        const provider = String(row[cols.TERCERO] || "").trim();
        if (provider) groups[key].providers[provider] = true;
      });

    return Object.keys(groups)
      .map((key) => groups[key])
      .sort((left, right) => left.date.getTime() - right.date.getTime())
      .slice(0, 5)
      .map((group) => [
        group.date,
        group.receipts,
        Object.keys(group.providers).join(", "),
        group.total,
      ]);
  }

  function appendDataListRequests_(requests, sheetId, widget, rows, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;
    const columns =
      widget.columns || (widget.width === 11 ? [2, 3, 3, 3] : [2, 4, 3, 3]);
    const headers = widget.headers || [
      "Referencia",
      "Tercero",
      "Vencimiento",
      "Importe Total",
    ];
    // Tipos por columna: "currency" y "number" se alinean a la derecha; "currency" además formatea en euros.
    const columnTypes = widget.columnTypes || [null, null, "date", "currency"];
    const headerStyle = Styles.headers.data;
    const cellStyle = Styles.cells.label;
    const isNumericColumn = (index) =>
      columnTypes[index] === "currency" || columnTypes[index] === "number";

    // Soporte para 1 o 2 cabeceras según requerimiento del estándar
    const headersCount =
      widget.headersCount !== undefined
        ? widget.headersCount
        : widget.title && headers
          ? 2
          : 1;
    const rowsCount =
      widget.rowsCount !== undefined
        ? widget.rowsCount
        : Math.max(1, widget.height - headersCount);

    if (widget.rightDivider) {
      requests.push({
        updateBorders: {
          range: {
            sheetId,
            startRowIndex: r0,
            endRowIndex: r1,
            startColumnIndex: c0,
            endColumnIndex: c1,
          },
          right: {
            style: "SOLID",
            width: 1,
            color: hexColor(Styles.dashboard.dataList.divider),
          },
        },
      });
    }

    let dataRowStart = r0;

    if (headersCount === 2) {
      // Cabecera 1: Título del widget (ancho completo)
      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: r0,
            endRowIndex: r0 + 1,
            startColumnIndex: c0,
            endColumnIndex: c1,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex: r0, columnIndex: c0 },
          rows: [
            {
              values: [
                {
                  userEnteredValue: { stringValue: widget.title },
                  userEnteredFormat: {
                    backgroundColor: hexColor(headerStyle.background),
                    textFormat: {
                      foregroundColor: hexColor(headerStyle.foreground),
                      bold: headerStyle.weight === "bold",
                    },
                    horizontalAlignment: "LEFT",
                    verticalAlignment: "MIDDLE",
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)",
        },
      });

      // Cabecera 2: Nombres de columnas
      let columnStart = c0;
      columns.forEach((width, index) => {
        requests.push({
          mergeCells: {
            range: {
              sheetId,
              startRowIndex: r0 + 1,
              endRowIndex: r0 + 2,
              startColumnIndex: columnStart,
              endColumnIndex: columnStart + width,
            },
            mergeType: "MERGE_ALL",
          },
        });
        requests.push({
          updateCells: {
            start: { sheetId, rowIndex: r0 + 1, columnIndex: columnStart },
            rows: [
              {
                values: [
                  {
                    userEnteredValue: { stringValue: headers[index] || "" },
                    userEnteredFormat: {
                      backgroundColor: hexColor(headerStyle.background),
                      textFormat: {
                        foregroundColor: hexColor(headerStyle.foreground),
                        bold: headerStyle.weight === "bold",
                      },
                      horizontalAlignment: isNumericColumn(index)
                        ? "RIGHT"
                        : "LEFT",
                    },
                  },
                ],
              },
            ],
            fields:
              "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
          },
        });
        columnStart += width;
      });
      dataRowStart = r0 + 2;
    } else {
      // Cabecera 1 única (columnas o título)
      if (headers && !widget.title) {
        let columnStart = c0;
        columns.forEach((width, index) => {
          requests.push({
            mergeCells: {
              range: {
                sheetId,
                startRowIndex: r0,
                endRowIndex: r0 + 1,
                startColumnIndex: columnStart,
                endColumnIndex: columnStart + width,
              },
              mergeType: "MERGE_ALL",
            },
          });
          requests.push({
            updateCells: {
              start: { sheetId, rowIndex: r0, columnIndex: columnStart },
              rows: [
                {
                  values: [
                    {
                      userEnteredValue: { stringValue: headers[index] || "" },
                      userEnteredFormat: {
                        backgroundColor: hexColor(headerStyle.background),
                        textFormat: {
                          foregroundColor: hexColor(headerStyle.foreground),
                          bold: headerStyle.weight === "bold",
                        },
                        horizontalAlignment: isNumericColumn(index)
                          ? "RIGHT"
                          : "LEFT",
                      },
                    },
                  ],
                },
              ],
              fields:
                "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
            },
          });
          columnStart += width;
        });
      } else {
        requests.push({
          mergeCells: {
            range: {
              sheetId,
              startRowIndex: r0,
              endRowIndex: r0 + 1,
              startColumnIndex: c0,
              endColumnIndex: c1,
            },
            mergeType: "MERGE_ALL",
          },
        });
        requests.push({
          updateCells: {
            start: { sheetId, rowIndex: r0, columnIndex: c0 },
            rows: [
              {
                values: [
                  {
                    userEnteredValue: { stringValue: widget.title },
                    userEnteredFormat: {
                      backgroundColor: hexColor(headerStyle.background),
                      textFormat: {
                        foregroundColor: hexColor(headerStyle.foreground),
                        bold: headerStyle.weight === "bold",
                      },
                      horizontalAlignment: "LEFT",
                      verticalAlignment: "MIDDLE",
                    },
                  },
                ],
              },
            ],
            fields:
              "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)",
          },
        });
      }
      dataRowStart = r0 + 1;
    }

    // Filas de datos
    for (let rowOffset = 0; rowOffset < rowsCount; rowOffset++) {
      const row = rows[rowOffset] || ["", "", "", ""];
      let columnStart = c0;
      columns.forEach((width, index) => {
        const value = row[index];
        const isCurrency = columnTypes[index] === "currency";
        const userEnteredValue =
          isNumericColumn(index) && typeof value === "number"
            ? { numberValue: value }
            : {
                stringValue:
                  value instanceof Date
                    ? Utilities.formatDate(
                        value,
                        Session.getScriptTimeZone(),
                        "dd/MM/yyyy",
                      )
                    : String(value || ""),
              };

        requests.push({
          mergeCells: {
            range: {
              sheetId,
              startRowIndex: dataRowStart + rowOffset,
              endRowIndex: dataRowStart + 1 + rowOffset,
              startColumnIndex: columnStart,
              endColumnIndex: columnStart + width,
            },
            mergeType: "MERGE_ALL",
          },
        });
        requests.push({
          updateCells: {
            start: {
              sheetId,
              rowIndex: dataRowStart + rowOffset,
              columnIndex: columnStart,
            },
            rows: [
              {
                values: [
                  {
                    userEnteredValue,
                    userEnteredFormat: {
                      backgroundColor: hexColor(cellStyle.background),
                      textFormat: {
                        foregroundColor: hexColor(cellStyle.foreground),
                        bold: cellStyle.weight === "bold",
                        italic: cellStyle.italic === true,
                      },
                      horizontalAlignment: isNumericColumn(index)
                        ? "RIGHT"
                        : "LEFT",
                      numberFormat: isCurrency
                        ? getSettingNumberFormat_("currency")
                        : undefined,
                    },
                  },
                ],
              },
            ],
            fields: isCurrency
              ? "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,numberFormat)"
              : "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
          },
        });
        columnStart += width;
      });
    }
  }

  /** PINTOR: Lista de Métricas del Engine (una fila por métrica: etiqueta + valor). */
  function appendMetricListRequests_(requests, sheetId, widget, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const r1 = r0 + widget.height;
    const c1 = c0 + widget.width;
    const labelColumns =
      widget.labelColumns ||
      (widget.width === 11 ? 7 : Math.ceil((widget.width * 2) / 3));
    const headerStyle = Styles.headers.data;
    const labelStyle = Styles.cells.label;

    if (widget.rightDivider) {
      requests.push({
        updateBorders: {
          range: {
            sheetId,
            startRowIndex: r0,
            endRowIndex: r1,
            startColumnIndex: c0,
            endColumnIndex: c1,
          },
          right: {
            style: "SOLID",
            width: 1,
            color: hexColor(Styles.dashboard.dataList.divider),
          },
        },
      });
    }

    // Título del widget (barra de cabecera)
    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r0 + 1,
          startColumnIndex: c0,
          endColumnIndex: c1,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { stringValue: widget.title },
                userEnteredFormat: {
                  backgroundColor: hexColor(headerStyle.background),
                  textFormat: {
                    foregroundColor: hexColor(headerStyle.foreground),
                    bold: headerStyle.weight === "bold",
                  },
                  horizontalAlignment: "LEFT",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)",
      },
    });

    (widget.rows || []).forEach((rowDef, index) => {
      const metric = Engine.getById(rowDef.metricId);
      if (!metric) return;
      const rowIndex = r0 + 1 + index;

      // Etiqueta (izquierda)
      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: rowIndex,
            endRowIndex: rowIndex + 1,
            startColumnIndex: c0,
            endColumnIndex: c0 + labelColumns,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex, columnIndex: c0 },
          rows: [
            {
              values: [
                {
                  userEnteredValue: {
                    stringValue: rowDef.label || metric.label,
                  },
                  note: rowDef.note || "",
                  userEnteredFormat: {
                    backgroundColor: hexColor(labelStyle.background),
                    textFormat: {
                      foregroundColor: hexColor(labelStyle.foreground),
                      bold: labelStyle.weight === "bold",
                    },
                    horizontalAlignment: "LEFT",
                    verticalAlignment: "MIDDLE",
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment),note",
        },
      });

      // Valor (derecha): referencia al rango con nombre del Engine, con el formato de la métrica
      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: rowIndex,
            endRowIndex: rowIndex + 1,
            startColumnIndex: c0 + labelColumns,
            endColumnIndex: c1,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex, columnIndex: c0 + labelColumns },
          rows: [
            {
              values: [
                {
                  userEnteredValue: { formulaValue: `=${rowDef.metricId}` },
                  userEnteredFormat: {
                    backgroundColor: hexColor(labelStyle.background),
                    numberFormat: getSettingNumberFormat_(metric.format),
                    textFormat: {
                      bold: true,
                      foregroundColor: hexColor(
                        Styles.dashboard.kpiCard.valueText,
                      ),
                    },
                    horizontalAlignment: "RIGHT",
                    verticalAlignment: "MIDDLE",
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(backgroundColor,numberFormat,textFormat,horizontalAlignment,verticalAlignment)",
        },
      });
    });
  }

  /** PINTOR: Matriz de Cashflow (Grid de Meses). */
  function appendMatrixGridRequests_(requests, sheetId, widget, ss, hexColor) {
    const r0 = widget.row - 1;
    const c0 = widget.col - 1;
    const totalMonths = widget.timeAxis.months || 12;
    const preferredLabelWidth = widget.labelWidth || 4;
    const minLabelWidth = Math.min(
      preferredLabelWidth,
      Math.max(1, widget.width - totalMonths - 1),
    );
    const availableTotalWidth = Math.max(
      1,
      widget.width - minLabelWidth - totalMonths,
    );
    const totalWidth = Math.min(widget.totalWidth || 2, availableTotalWidth);
    const colWidth = Math.max(
      1,
      Math.floor((widget.width - minLabelWidth - totalWidth) / totalMonths),
    );
    const labelWidth = widget.width - totalWidth - colWidth * totalMonths;

    let matrizDatos = [];
    const matrizSheetName =
      (typeof SystemCatalog !== "undefined" &&
        typeof SystemCatalog.getSheetName === "function" &&
        SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.CASHFLOW_ENGINE)) ||
      "Matriz_Cashflow";
    const matrizSheet = ss.getSheetByName(matrizSheetName);
    if (matrizSheet) matrizDatos = matrizSheet.getDataRange().getValues();
    const matrixHeaders = matrizDatos.length > 0 ? matrizDatos[0] : [];
    const currentYear = new Date().getFullYear();
    const monthColumnIndexes = new Array(totalMonths)
      .fill(null)
      .map((_, monthIndex) =>
        matrixHeaders.findIndex(
          (header) =>
            header instanceof Date &&
            header.getFullYear() === currentYear &&
            header.getMonth() === monthIndex,
        ),
      );

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0,
          endRowIndex: r0 + 1,
          startColumnIndex: c0,
          endColumnIndex: c0 + widget.width,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0, columnIndex: c0 },
        rows: [
          {
            values: [
              {
                userEnteredValue: { stringValue: widget.title },
                userEnteredFormat: {
                  backgroundColor: hexColor(
                    Styles.dashboard.matrixGrid.headerBg,
                  ),
                  textFormat: {
                    foregroundColor: hexColor(
                      Styles.dashboard.matrixGrid.headerText,
                    ),
                    bold: true,
                    fontSize: 10,
                  },
                  verticalAlignment: "MIDDLE",
                  padding: { left: 10 },
                },
              },
            ],
          },
        ],
        fields:
          "userEnteredValue,userEnteredFormat(backgroundColor,textFormat,verticalAlignment,padding)",
      },
    });

    let currentCursor = c0 + labelWidth;
    const monthNames =
      typeof UiText !== "undefined" &&
      typeof UiText.getMonthNames === "function"
        ? UiText.getMonthNames()
        : [
            "Ene",
            "Feb",
            "Mar",
            "Abr",
            "May",
            "Jun",
            "Jul",
            "Ago",
            "Sep",
            "Oct",
            "Nov",
            "Dic",
          ];
    const currentMonthIndex = new Date().getMonth();

    for (let i = 0; i < totalMonths; i++) {
      const isCurrentMonth = i === currentMonthIndex;
      const isForecastMonth = i > currentMonthIndex;
      const background = isCurrentMonth
        ? Styles.dashboard.matrixGrid.currentMonthBg
        : isForecastMonth && Styles.dashboard.matrixGrid.forecastMonthBg
          ? Styles.dashboard.matrixGrid.forecastMonthBg
          : Styles.dashboard.matrixGrid.defaultMonthBg;

      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: r0 + 1,
            endRowIndex: r0 + 2,
            startColumnIndex: currentCursor,
            endColumnIndex: currentCursor + colWidth,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex: r0 + 1, columnIndex: currentCursor },
          rows: [
            {
              values: [
                {
                  userEnteredValue: {
                    stringValue: (monthNames[i] || "").toUpperCase(),
                  },
                  userEnteredFormat: {
                    backgroundColor: hexColor(background),
                    textFormat: { bold: true, fontSize: 9 },
                    horizontalAlignment: "CENTER",
                    verticalAlignment: "MIDDLE",
                  },
                },
              ],
            },
          ],
          fields: "userEnteredValue,userEnteredFormat",
        },
      });

      if (isCurrentMonth) {
        requests.push({
          updateBorders: {
            range: {
              sheetId,
              startRowIndex: r0 + 1,
              endRowIndex: r0 + 2 + widget.rows.length,
              startColumnIndex: currentCursor,
              endColumnIndex: currentCursor + colWidth,
            },
            left: {
              style: "SOLID_MEDIUM",
              color: hexColor(Styles.dashboard.matrixGrid.highlightBorder),
            },
            right: {
              style: "SOLID_MEDIUM",
              color: hexColor(Styles.dashboard.matrixGrid.highlightBorder),
            },
          },
        });
      }

      currentCursor += colWidth;
    }

    requests.push({
      mergeCells: {
        range: {
          sheetId,
          startRowIndex: r0 + 1,
          endRowIndex: r0 + 2,
          startColumnIndex: currentCursor,
          endColumnIndex: currentCursor + totalWidth,
        },
        mergeType: "MERGE_ALL",
      },
    });
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: r0 + 1, columnIndex: currentCursor },
        rows: [
          {
            values: [
              {
                userEnteredValue: { stringValue: "TOTAL" },
                userEnteredFormat: {
                  backgroundColor: hexColor(
                    Styles.dashboard.matrixGrid.headerBg,
                  ),
                  textFormat: {
                    foregroundColor: hexColor(
                      Styles.dashboard.matrixGrid.headerText,
                    ),
                    bold: true,
                    fontSize: 9,
                  },
                  horizontalAlignment: "CENTER",
                  verticalAlignment: "MIDDLE",
                },
              },
            ],
          },
        ],
        fields: "userEnteredValue,userEnteredFormat",
      },
    });

    widget.rows.forEach((rowDef, index) => {
      const rowIdx = r0 + 2 + index;

      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: rowIdx,
            endRowIndex: rowIdx + 1,
            startColumnIndex: c0,
            endColumnIndex: c0 + labelWidth,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex: rowIdx, columnIndex: c0 },
          rows: [
            {
              values: [
                {
                  userEnteredValue: { stringValue: rowDef.label },
                  userEnteredFormat: {
                    textFormat: { bold: rowDef.isSum === true, fontSize: 9 },
                    horizontalAlignment: "LEFT",
                    verticalAlignment: "MIDDLE",
                    padding: { left: 10 },
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment,padding)",
        },
      });

      let filaDatos = [];
      let totalValue = "";
      if (matrizDatos.length > 0 && rowDef.sourceId) {
        const foundRow = matrizDatos
          .slice(1)
          .find((row) => row[0] === rowDef.sourceId);
        if (foundRow) {
          filaDatos = monthColumnIndexes.map((columnIndex) =>
            columnIndex === -1 ? "" : foundRow[columnIndex],
          );
          const numericValues = filaDatos.filter(
            (value) => typeof value === "number",
          );
          totalValue =
            rowDef.totalMode === "first"
              ? numericValues[0]
              : rowDef.totalMode === "last"
                ? numericValues[numericValues.length - 1]
                : numericValues.reduce((sum, value) => sum + value, 0);
        }
      }

      currentCursor = c0 + labelWidth;
      for (let i = 0; i < totalMonths; i++) {
        const valorMes = typeof filaDatos[i] === "number" ? filaDatos[i] : "";

        requests.push({
          mergeCells: {
            range: {
              sheetId,
              startRowIndex: rowIdx,
              endRowIndex: rowIdx + 1,
              startColumnIndex: currentCursor,
              endColumnIndex: currentCursor + colWidth,
            },
            mergeType: "MERGE_ALL",
          },
        });
        requests.push({
          updateCells: {
            start: { sheetId, rowIndex: rowIdx, columnIndex: currentCursor },
            rows: [
              {
                values: [
                  {
                    userEnteredValue:
                      typeof valorMes === "number"
                        ? { numberValue: valorMes }
                        : { stringValue: String(valorMes) },
                    userEnteredFormat: {
                      numberFormat:
                        typeof valorMes === "number"
                          ? getSettingNumberFormat_("currency")
                          : undefined,
                      textFormat: { bold: rowDef.isSum === true, fontSize: 9 },
                      horizontalAlignment: "RIGHT",
                      verticalAlignment: "MIDDLE",
                    },
                  },
                ],
              },
            ],
            fields:
              "userEnteredValue,userEnteredFormat(numberFormat,textFormat,horizontalAlignment,verticalAlignment)",
          },
        });
        currentCursor += colWidth;
      }

      requests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: rowIdx,
            endRowIndex: rowIdx + 1,
            startColumnIndex: currentCursor,
            endColumnIndex: currentCursor + totalWidth,
          },
          mergeType: "MERGE_ALL",
        },
      });
      requests.push({
        updateCells: {
          start: { sheetId, rowIndex: rowIdx, columnIndex: currentCursor },
          rows: [
            {
              values: [
                {
                  userEnteredValue:
                    typeof totalValue === "number"
                      ? { numberValue: totalValue }
                      : { stringValue: "" },
                  userEnteredFormat: {
                    backgroundColor: hexColor(
                      Styles.dashboard.matrixGrid.defaultMonthBg,
                    ),
                    numberFormat: getSettingNumberFormat_("currency"),
                    textFormat: { bold: true, fontSize: 9 },
                    horizontalAlignment: "RIGHT",
                    verticalAlignment: "MIDDLE",
                  },
                },
              ],
            },
          ],
          fields:
            "userEnteredValue,userEnteredFormat(backgroundColor,numberFormat,textFormat,horizontalAlignment,verticalAlignment)",
        },
      });

      if (rowDef.divider) {
        requests.push({
          updateBorders: {
            range: {
              sheetId,
              startRowIndex: rowIdx,
              endRowIndex: rowIdx + 1,
              startColumnIndex: c0,
              endColumnIndex: c0 + widget.width,
            },
            bottom: {
              style: "SOLID",
              color: hexColor(Styles.dashboard.matrixGrid.rowDivider),
            },
          },
        });
      }
    });
  }

  // Revelamos únicamente el contrato público del Dashboard
  return Object.freeze({
    refreshDashboard,
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.DashboardCore = DashboardCore;
}

/** Puente global: Google Sheets requiere que los handlers de menú vivan en el ámbito global. */
function refreshDashboard() {
  return DashboardCore.refreshDashboard();
}
