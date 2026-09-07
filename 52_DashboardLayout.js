/**
 * 52_DashboardLayout.js
 * Catálogo de Widgets y Motor de Reflujo (Flow Engine)
 */

const DASHBOARD_WIDGETS = Object.freeze([
  Object.freeze({ type: "SECTION_TITLE", title: "LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)", width: 24, height: 1 }),
  Object.freeze({ type: "KPI_CARD", metricId: "SALDO_BANCARIO", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "min_cash" }),
  Object.freeze({ type: "KPI_CARD", metricId: "CAJA_DISPONIBLE", width: 5, height: 3, dangerThresholdKey: "min_cash_protected", thresholdKey: "min_cash" }),
  Object.freeze({ type: "KPI_CARD", metricId: "RUNWAY_MESES", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "security_reserve_months" }),
  Object.freeze({ type: "KPI_CARD", metricId: "POSICION_NETA", width: 5, height: 3, thresholdValue: 0 }),
  Object.freeze({ type: "SECTION_TITLE", title: "SALUD DEL NEGOCIO Y RENTABILIDAD", width: 24, height: 1 }),
  Object.freeze({ type: "KPI_CARD", metricId: "VENTAS_NETAS", width: 5, height: 3, thresholdValue: 0 }),
  Object.freeze({ type: "KPI_CARD", metricId: "RESULTADO_OPERATIVO", width: 5, height: 3, thresholdValue: 0 }),
  Object.freeze({ type: "KPI_CARD", metricId: "MARGEN_OPERATIVO", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "margin_target" }),
  Object.freeze({ type: "KPI_CARD", metricId: "FLUJO_CAJA", width: 5, height: 3, thresholdValue: 0 })
]);

/**
 * Calcula las coordenadas absolutas (row, col) para cada widget activo.
 * Implementa un sistema de reflujo (retorno de carro) basado en 24 columnas.
 * Usa índices base 1 (A=1, B=2, Fila 1=1) para poder mapear a celdas fácilmente.
 */
function calculateLayout(widgets) {
  const config = {
    startRow: 2,       // Empezamos en la fila 2 (margen superior visual)
    startCol: 2,       // Empezamos en la Columna B (margen izquierdo)
    maxGridWidth: 24,  // Ancho útil de 24 columnas
    gapX: 1,           // 1 columna de separación horizontal (pasillo)
    gapY: 1            // 1 fila de separación vertical
  };

  let currentRow = config.startRow;
  let currentCol = config.startCol;
  let currentRowHeight = 0;

  const layout = [];

  widgets.forEach(widget => {
    // 1. Filtrar widgets inactivos (por ejemplo, alertas apagadas)
    if (typeof widget.condition === "function" && !widget.condition()) return;

    // 2. Comprobar si cabe en la fila actual (Retorno de carro)
    const spaceNeeded = widget.width;
    const availableSpace = (config.startCol + config.maxGridWidth) - currentCol;

    if (spaceNeeded > availableSpace) {
      currentRow += currentRowHeight + config.gapY;
      currentCol = config.startCol;
      currentRowHeight = 0;
    }

    // 3. Clonar y asignar coordenadas absolutas
    layout.push(Object.assign({}, widget, {
      row: currentRow,
      col: currentCol
    }));

    // 4. Actualizar el estado del cursor
    currentCol += widget.width + config.gapX;
    if (widget.height > currentRowHeight) {
      currentRowHeight = widget.height;
    }
  });

  return layout;
}
