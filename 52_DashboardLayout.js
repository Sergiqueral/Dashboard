/**
 * 52_DashboardLayout.js
 * Catálogo de Widgets y Motor de Reflujo (Flow Engine)
 */

const DASHBOARD_WIDGETS = Object.freeze([
  Object.freeze({ type: "LAST_SYNC", width: 24, height: 1, fixedRow: 1 }),
  Object.freeze({ type: "SECTION_TITLE", title: "LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)", width: 24, height: 1 }),
  Object.freeze({ type: "KPI_CARD", metricId: "CAJA_TEORICA", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "min_cash", note: "Dinero que debería haber en el banco según el saldo inicial y todos los cobros y pagos realizados, IVA incluido." }),
  Object.freeze({ type: "KPI_CARD", metricId: "CAJA_DISPONIBLE", width: 5, height: 3, dangerThresholdKey: "min_cash_protected", thresholdKey: "min_cash", note: "Liquidez después de reservar el IVA estimado pendiente." }),
  Object.freeze({ type: "KPI_CARD", metricId: "RUNWAY_MESES", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "security_reserve_months", note: "Meses de gastos que la caja disponible puede cubrir." }),
  Object.freeze({ type: "KPI_CARD", metricId: "POSICION_NETA", width: 5, height: 3, thresholdValue: 0, invertColorLogic: true, note: "Saldo neto de cobros y pagos pendientes. El dashboard considera favorables los valores negativos y deja el cero neutral." }),
  Object.freeze({ type: "SECTION_TITLE", title: "SALUD DEL NEGOCIO Y RENTABILIDAD", width: 24, height: 1 }),
  Object.freeze({ type: "KPI_CARD", metricId: "VENTAS_NETAS", width: 5, height: 3, thresholdValue: 0, note: "Ingresos netos acumulados de ventas y abonos." }),
  Object.freeze({ type: "KPI_CARD", metricId: "RESULTADO_OPERATIVO", width: 5, height: 3, thresholdValue: 0, note: "Resultado acumulado antes de financiación e impuestos." }),
  Object.freeze({ type: "KPI_CARD", metricId: "MARGEN_OPERATIVO", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "margin_target", note: "Rentabilidad operativa frente al objetivo definido en Ajustes." }),
  Object.freeze({ type: "KPI_CARD", metricId: "FLUJO_CAJA", width: 5, height: 3, thresholdValue: 0, note: "Flujo neto de operaciones ya cobradas o pagadas." }),
  Object.freeze({ type: "SECTION_TITLE", title: "ACCIÓN INMEDIATA", width: 24, height: 1 }),
  Object.freeze({ type: "DATA_LIST", title: "Top 5 Clientes Morosos", sourceSheetKey: "sales", mode: "overdue", width: 11, height: 7, columns: [2, 3, 3, 3], rightDivider: true }),
  Object.freeze({ type: "DATA_LIST", title: "Top 5 Próximos Pagos", sourceSheetKey: "purchases", mode: "upcoming", width: 12, height: 7 })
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

    if (widget.fixedRow) {
      layout.push(Object.assign({}, widget, { row: widget.fixedRow, col: config.startCol }));
      return;
    }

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
    currentCol += widget.width + (widget.gapAfter === undefined ? config.gapX : widget.gapAfter);
    if (widget.height > currentRowHeight) {
      currentRowHeight = widget.height;
    }
  });

  return layout;
}
