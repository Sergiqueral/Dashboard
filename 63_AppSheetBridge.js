/**
 * 63_AppSheetBridge.js
 * Nivel: Capa de Presentación / Integración Externa
 * Responsabilidad: Puente de datos y sincronización para Google AppSheet.
 * Normaliza métricas relacionales (App_KPIs), series temporales (App_Cashflow)
 * y estado transaccional (App_Control) para consumo móvil/web.
 */

const AppSheetBridge = (function () {
  /**
   * Resuelve el nombre de hoja desde el catálogo o fallback.
   * @private
   */
  function getSheetName_(key, fallback) {
    if (
      typeof SystemCatalog !== "undefined" &&
      typeof SystemCatalog.getSheetName === "function"
    ) {
      return SystemCatalog.getSheetName(key, fallback);
    }
    return fallback;
  }

  /**
   * Formatea un valor numérico para presentación en AppSheet.
   * @private
   */
  function formatKpiValue_(val, type) {
    const num = Number(val) || 0;
    if (type === "CURRENCY") {
      return (
        num.toLocaleString("es-ES", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) + " €"
      );
    }
    if (type === "PERCENT") {
      return (num * 100).toFixed(1) + "%";
    }
    if (type === "DAYS") {
      return Math.round(num) + " días";
    }
    if (type === "RATIO") {
      return num.toFixed(2);
    }
    return String(val != null ? val : "");
  }

  /**
   * Catálogo de tarjetas KPI estándar preparadas para vistas Cards/Gallery en AppSheet.
   * @private
   */
  const KPI_CARDS_DEFINITION = Object.freeze([
    {
      id: "SALDO_BANCARIO",
      title: "Saldo Tesorería",
      category: "Tesorería",
      icon: "account_balance",
      color: "#007da5",
      type: "CURRENCY",
    },
    {
      id: "FACTURACION_MES",
      title: "Facturación Mes",
      category: "Ingresos",
      icon: "trending_up",
      color: "#1b5e20",
      type: "CURRENCY",
    },
    {
      id: "GASTOS_MES",
      title: "Gastos Mes",
      category: "Gastos",
      icon: "trending_down",
      color: "#c62828",
      type: "CURRENCY",
    },
    {
      id: "MARGEN_NETO_MES",
      title: "Margen Neto Mes",
      category: "Rentabilidad",
      icon: "pie_chart",
      color: "#2e7d32",
      type: "PERCENT",
    },
    {
      id: "COBROS_TOTAL",
      title: "Cobros Pendientes",
      category: "Riesgo",
      icon: "schedule",
      color: "#e65100",
      type: "CURRENCY",
    },
    {
      id: "PAGOS_TOTAL",
      title: "Pagos Pendientes",
      category: "Riesgo",
      icon: "payment",
      color: "#b71c1c",
      type: "CURRENCY",
    },
    {
      id: "DSCR",
      title: "Cobertura Deuda (DSCR)",
      category: "Solvencia",
      icon: "security",
      color: "#1565c0",
      type: "RATIO",
    },
    {
      id: "ROE",
      title: "Rentabilidad Fondos Propios (ROE)",
      category: "Rentabilidad",
      icon: "insights",
      color: "#00838f",
      type: "PERCENT",
    },
    {
      id: "CICLO_CONVERSION_EFECTIVO",
      title: "Ciclo Conversión Caja (CCE)",
      category: "Eficiencia",
      icon: "sync",
      color: "#4527a0",
      type: "DAYS",
    },
    {
      id: "LIQUIDEZ_TOTAL",
      title: "Liquidez Total Disponible",
      category: "Tesorería",
      icon: "savings",
      color: "#007da5",
      type: "CURRENCY",
    },
    {
      id: "RUNWAY_MESES",
      title: "Meses de Supervivencia (Runway)",
      category: "Solvencia",
      icon: "timer",
      color: "#2e7d32",
      type: "RATIO",
    },
    {
      id: "PUNTO_EQUILIBRIO_MES",
      title: "Punto de Equilibrio Mes",
      category: "Eficiencia",
      icon: "balance",
      color: "#546e7a",
      type: "CURRENCY",
    },
  ]);

  /**
   * Refresca las 3 hojas puente (App_KPIs, App_Cashflow, App_Control) para AppSheet.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} ss Instancia activa del libro.
   * @return {boolean} True si se actualizaron las tablas con éxito.
   */
  function refreshBridgeData(ss) {
    let spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) return false;

    if (typeof SpreadsheetApp !== "undefined" && SpreadsheetApp.openById) {
      try {
        const freshSs = SpreadsheetApp.openById(spreadsheet.getId());
        if (freshSs) spreadsheet = freshSs;
      } catch (e) {}
    }

    const kpisSheetName = getSheetName_("app_kpis", "App_KPIs");
    const cashflowSheetName = getSheetName_("app_cashflow", "App_Cashflow");
    const controlSheetName = getSheetName_("app_control", "App_Control");

    const kpisSheet = spreadsheet.getSheetByName(kpisSheetName);
    const cashflowSheet = spreadsheet.getSheetByName(cashflowSheetName);
    const controlSheet = spreadsheet.getSheetByName(controlSheetName);

    // 1. POBLAR TABLA APP_KPIS
    if (kpisSheet) {
      const engineSheetName = getSheetName_("engine", "Cálculos");
      const engineSheet = spreadsheet.getSheetByName(engineSheetName);
      const metricsMap = {};

      if (engineSheet && engineSheet.getLastRow() >= 2) {
        const engineRows = engineSheet
          .getRange(2, 1, engineSheet.getLastRow() - 1, 3)
          .getValues();
        for (let i = 0; i < engineRows.length; i++) {
          const id = String(engineRows[i][0] || "").trim();
          if (id) {
            metricsMap[id] = engineRows[i][2];
          }
        }
      }

      const kpiRows = KPI_CARDS_DEFINITION.map((card) => {
        const rawVal = metricsMap[card.id];
        const numVal = Number(rawVal) || 0;
        const formattedVal = formatKpiValue_(rawVal, card.type);
        const tendencia = numVal >= 0 ? "Normal" : "Alerta";
        return [
          card.id,
          card.title,
          formattedVal,
          numVal,
          card.category,
          tendencia,
          card.icon,
          card.color,
        ];
      });

      if (kpiRows.length > 0) {
        kpisSheet
          .getRange(2, 1, kpiRows.length, kpiRows[0].length)
          .setValues(kpiRows);
        const oldRows = kpisSheet.getLastRow() - (1 + kpiRows.length);
        if (oldRows > 0) {
          kpisSheet
            .getRange(2 + kpiRows.length, 1, oldRows, kpiRows[0].length)
            .clearContent();
        }
      }
    }

    // 2. POBLAR TABLA APP_CASHFLOW
    if (cashflowSheet) {
      const matrixSheetName = getSheetName_(
        "cashflow_engine",
        "Matriz_Cashflow",
      );
      const matrixSheet = spreadsheet.getSheetByName(matrixSheetName);

      if (
        matrixSheet &&
        matrixSheet.getLastRow() >= 2 &&
        matrixSheet.getLastColumn() >= 7
      ) {
        const numCols = matrixSheet.getLastColumn();
        const headerRow = matrixSheet.getRange(1, 1, 1, numCols).getValues()[0];
        const matrixRows = matrixSheet
          .getRange(2, 1, matrixSheet.getLastRow() - 1, numCols)
          .getValues();

        const findRowValues = (metricId) => {
          const match = matrixRows.find(
            (r) => String(r[0] || "").trim() === metricId,
          );
          return match ? match : [];
        };

        const cobrosRow = findRowValues("COBROS_TOTAL");
        const pagosRow = findRowValues("PAGOS_TOTAL");
        const flujoRow = findRowValues("FLUJO_NETO");
        const saldoRow = findRowValues("SALDO_FINAL");

        // Los meses empiezan en la columna 7 (índice 6) y terminan antes de Total/Promedio (-2 columnas)
        const monthColsEnd = numCols - 2;
        const cashflowRows = [];

        for (let c = 6; c < monthColsEnd; c++) {
          const headerDate = headerRow[c];
          let mesKey = "";
          let mesEtiqueta = "";

          if (headerDate instanceof Date && !isNaN(headerDate.getTime())) {
            const y = headerDate.getFullYear();
            const m = String(headerDate.getMonth() + 1).padStart(2, "0");
            mesKey = `${y}-${m}`;
            mesEtiqueta = headerDate.toLocaleDateString("es-ES", {
              month: "short",
              year: "2-digit",
            });
          } else {
            mesKey = String(headerDate || `Mes_${c - 5}`);
            mesEtiqueta = mesKey;
          }

          const cobros = Number(cobrosRow[c]) || 0;
          const pagos = Number(pagosRow[c]) || 0;
          const flujo = Number(flujoRow[c]) || 0;
          const saldo = Number(saldoRow[c]) || 0;

          cashflowRows.push([mesKey, mesEtiqueta, cobros, pagos, flujo, saldo]);
        }

        if (cashflowRows.length > 0) {
          cashflowSheet
            .getRange(2, 1, cashflowRows.length, cashflowRows[0].length)
            .setValues(cashflowRows);
          const oldRows =
            cashflowSheet.getLastRow() - (1 + cashflowRows.length);
          if (oldRows > 0) {
            cashflowSheet
              .getRange(
                2 + cashflowRows.length,
                1,
                oldRows,
                cashflowRows[0].length,
              )
              .clearContent();
          }
        }
      }
    }

    // 3. POBLAR TABLA APP_CONTROL
    if (controlSheet) {
      let totalRecords = 0;
      const countDataRows = (key, fallback) => {
        const sh = spreadsheet.getSheetByName(getSheetName_(key, fallback));
        return sh && sh.getLastRow() >= 2 ? sh.getLastRow() - 1 : 0;
      };

      totalRecords += countDataRows("sales", "Ventas");
      totalRecords += countDataRows("purchases", "Compras");
      totalRecords += countDataRows("refunds", "Abonos");
      totalRecords += countDataRows("expenses", "Gastos");

      const now = new Date();
      controlSheet
        .getRange(2, 1, 1, 5)
        .setValues([["CONTROL_SYNC", now, "OK", totalRecords, "NO"]]);
    }

    return true;
  }

  /**
   * Dispara una sincronización orquestada desde AppSheet, recalculando todas
   * las matrices financieras y actualizando las tablas puente de AppSheet.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet=} ss Instancia activa del libro.
   * @return {{success: boolean, message: string, timestamp: string}}
   */
  function syncFromApp(ss) {
    const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) {
      return {
        success: false,
        message: "No hay hoja activa.",
        timestamp: new Date().toISOString(),
      };
    }

    // Actualizamos estado en App_Control para feedback visual
    const controlSheet = spreadsheet.getSheetByName(
      getSheetName_("app_control", "App_Control"),
    );
    if (controlSheet) {
      controlSheet.getRange(2, 3).setValue("Sincronizando");
    }

    try {
      if (
        typeof ProviderGateway !== "undefined" &&
        typeof SyncGateway !== "undefined" &&
        typeof SyncGateway.runSynchronizedSync === "function"
      ) {
        const provider = ProviderGateway.getActiveProvider();
        if (provider) {
          const credentials = ProviderGateway.getCredentials(provider);
          SyncGateway.runSynchronizedSync(provider, credentials);
        }
      }

      // Reconstrucción de la matriz y el dashboard
      if (
        typeof CashflowMatrix !== "undefined" &&
        typeof CashflowMatrix.build === "function"
      ) {
        CashflowMatrix.build(spreadsheet);
      }
      if (
        typeof DashboardCore !== "undefined" &&
        typeof DashboardCore.refreshDashboard === "function"
      ) {
        DashboardCore.refreshDashboard(spreadsheet);
      }

      // Volcado a las tablas de AppSheet
      refreshBridgeData(spreadsheet);

      return {
        success: true,
        message: "Sincronización completada con éxito.",
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      if (controlSheet) {
        controlSheet.getRange(2, 3).setValue("ERROR");
      }
      return {
        success: false,
        message: err.message || String(err),
        timestamp: new Date().toISOString(),
      };
    }
  }

  return Object.freeze({
    refreshBridgeData,
    syncFromApp,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.AppSheetBridge = AppSheetBridge;
}

// ============================================================================
// PUNTOS DE ENTRADA GLOBALES PARA APPSHEET AUTOMATIONS
// ============================================================================

/**
 * Función global consumible directamente por tareas "Call a script" de AppSheet.
 * Sincroniza transacciones del ERP, reconstruye tesorería y refresca App_KPIs.
 */
function appSheetTriggerSync() {
  return AppSheetBridge.syncFromApp();
}

/**
 * Función global para forzar la actualización de las tarjetas y series de AppSheet
 * sin necesidad de consultar el ERP externo.
 */
function appSheetRefreshViews() {
  return AppSheetBridge.refreshBridgeData();
}
