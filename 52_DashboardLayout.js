/**
 * ============================================================================
 * 52_DashboardLayout.js
 * Catálogo de Widgets y Motor de Reflujo (Flow Engine)
 * ============================================================================
 */

/**
 * 1. ENUMS: Prevención de errores tipográficos en los contratos.
 */
const WIDGET_TYPES = Object.freeze({
  LAST_SYNC: "LAST_SYNC", // Última sincronización del dashboard
  SECTION_TITLE: "SECTION_TITLE", // Título de sección del dashboard
  KPI_CARD: "KPI_CARD", // Tarjeta de indicador clave de rendimiento (KPI)
  DATA_LIST: "DATA_LIST", // Lista de datos en formato tabular
  MATRIX_GRID: "MATRIX_GRID" // Matriz de datos en formato de cuadrícula
});

/**
 * 2. CATÁLOGO VISUAL: Estructura del Dashboard.
 * El motor de reflujo agrupará las tarjetas basándose en su 'width' (máx 24).
 */
const DASHBOARD_WIDGETS = Object.freeze([
  // ==========================================================================
  // CABECERA DEL DASHBOARD
  // ==========================================================================
  Object.freeze({ type: WIDGET_TYPES.LAST_SYNC, width: 24, height: 1, fixedRow: 1 }), // Última sincronización del dashboard

  // ==========================================================================
  // SECCIÓN 1: LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)
  // Ancho total: 4 + 5 + 5 + 5 + 5 = 24 columnas
  // ==========================================================================
  Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)", width: 24, height: 1 }), // Título de la sección de liquidez y solvencia (supervivencia)
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "DESCUADRE_CAJA", width: 4, height: 3, thresholdValue: 0, note: "Diferencia entre el banco real y nuestra caja teórica."}), // Tarjeta de KPI para el descuadre de caja
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "CAJA_TEORICA", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "min_cash", note: "Dinero que debería haber en el banco según el saldo inicial y todos los cobros y pagos realizados." }), // Tarjeta de KPI para la caja teórica
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "CAJA_DISPONIBLE", width: 5, height: 3, dangerThresholdKey: "min_cash_protected", thresholdKey: "min_cash", note: "Liquidez después de reservar el IVA estimado pendiente." }), // Tarjeta de KPI para la caja disponible
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RUNWAY_MESES", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "security_reserve_months", note: "Meses de gastos que la caja disponible puede cubrir." }), // Tarjeta de KPI para el runway en meses
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "POSICION_NETA", width: 5, height: 3, thresholdValue: 0, invertColorLogic: true, note: "Saldo neto de cobros y pagos pendientes. Negativo = a nuestro favor." }), // Tarjeta de KPI para la posición neta

  // ==========================================================================
  // SECCIÓN 2: SALUD DEL NEGOCIO Y RENTABILIDAD
  // Ancho total: 6 + 6 + 6 + 6 = 24 columnas
  // ==========================================================================
  Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "SALUD DEL NEGOCIO Y RENTABILIDAD", width: 24, height: 1 }), // Título de la sección de salud del negocio y rentabilidad
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "VENTAS_NETAS", width: 6, height: 3, thresholdValue: 0, note: "Ingresos netos acumulados de ventas y abonos." }), // Tarjeta de KPI para las ventas netas
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RESULTADO_OPERATIVO", width: 6, height: 3, thresholdValue: 0, note: "EBITDA: Resultado acumulado antes de financiación e impuestos." }), // Tarjeta de KPI para el resultado operativo
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "MARGEN_OPERATIVO", width: 6, height: 3, dangerThresholdValue: 0, thresholdKey: "margin_target", note: "Rentabilidad operativa frente al objetivo definido en Ajustes." }), // Tarjeta de KPI para el margen operativo
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "FLUJO_CAJA", width: 6, height: 3, thresholdValue: 0, note: "Flujo neto de operaciones ya cobradas o pagadas." }), // Tarjeta de KPI para el flujo de caja

  // ==========================================================================
  // SECCIÓN 3: CAPITAL CIRCULANTE (DEUDAS Y COMPROMISOS)
  // Ancho total: 6 + 6 + 6 + 6 = 24 columnas
  // ==========================================================================
  Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "DEUDAS Y COMPROMISOS (CAPITAL CIRCULANTE)", width: 24, height: 1 }), // Título de la sección de deudas y compromisos (capital circulante)
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "PENDIENTE_COBRO", width: 6, height: 3, thresholdValue: 0, note: "Dinero total que los clientes nos deben (esté vencido o no)." }), // Tarjeta de KPI para el pendiente de cobro
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "MOROSIDAD_CLIENTES", width: 6, height: 3, dangerThresholdValue: 1, thresholdValue: 0, invertColorLogic: true, note: "Facturas de clientes cuya fecha de vencimiento ya ha pasado." }), // Tarjeta de KPI para la morosidad de clientes
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RATIO_MOROSIDAD", width: 6, height: 3, dangerThresholdValue: 0.15, thresholdValue: 0.05, invertColorLogic: true, note: "Porcentaje de la deuda que ya está vencida (>15% requiere acción)." }), // Tarjeta de KPI para el ratio de morosidad
  Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "PENDIENTE_PAGO", width: 6, height: 3, thresholdValue: 0, note: "Obligaciones pendientes con proveedores y acreedores." }), // Tarjeta de KPI para el pendiente de pago

  // ==========================================================================
  // SECCIÓN 4: ACCIÓN INMEDIATA (LISTAS DE DATOS)
  // Ancho total: 12 + 12 = 24 columnas
  // ==========================================================================
  Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "ACCIÓN INMEDIATA", width: 24, height: 1 }),
  Object.freeze({ type: WIDGET_TYPES.DATA_LIST, title: "Top 5 Clientes Morosos", sourceSheetKey: "sales", mode: "overdue", width: 12, height: 7, columns: [2, 3, 3, 4], rightDivider: true }),
  Object.freeze({ type: WIDGET_TYPES.DATA_LIST, title: "Top 5 Próximos Pagos", sourceSheetKey: "purchases", mode: "upcoming", width: 12, height: 7, columns: [2, 3, 3, 4] }),

  // ==========================================================================
  // SECCIÓN 5: PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)
  // Ancho total: 24 columnas. Altura total: 7 filas (1 Título + 1 Cabecera + 5 Filas)
  // ==========================================================================
  Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "PROYECCIÓN Y TESORERÍA (CASHFLOW)", width: 24, height: 1 }),
  Object.freeze({
    type: WIDGET_TYPES.MATRIX_GRID,
    title: "HISTÓRICO Y PROYECCIÓN (5 meses atrás + actual + 4 meses adelante)",
    width: 24,
    height: 7,
    labelWidth: 4, // 4 columnas para los títulos de la izquierda
    timeAxis: { pastMonths: 5, futureMonths: 4 }, // 10 meses en total * 2 columnas c/u = 20 columnas
    rows: [
      { label: "(+) Cobros/Ventas del Mes", sourceId: "MATRIX_COBROS", divider: false },
      { label: "(-) Pagos (Compras + Gastos)", sourceId: "MATRIX_PAGOS", divider: true },
      // ---> CORREGIDO: Fuera sumRange, añadimos sourceId.
      { label: "(=) Flujo Neto del Mes", sourceId: "MATRIX_FLUJO_NETO", isSum: true, divider: false },
      { label: "(🏦) Saldo Acumulado Estimado", sourceId: "MATRIX_SALDO", divider: true },
      { label: "(=) Beneficio del Mes (Devengo)", sourceId: "MATRIX_BENEFICIO", divider: false }
    ]
  })

  // TODO: [POST-MVP] Widgets Dinámicos (Extensibilidad)
  // En lugar de exportar solo DASHBOARD_WIDGETS, la función calculateLayout()
  // deberá leer la hoja "Mis KPIs", generar objetos { type: WIDGET_TYPES.CUSTOM_KPI_CARD ... } al vuelo,
  // y concatenarlos a este array estático antes de calcular las coordenadas.
]);

/**
 * 3. CONFIGURACIÓN DEL MOTOR DE REFLUJO
 */
const DEFAULT_LAYOUT_CONFIG = Object.freeze({
  startRow: 2,       // Empezamos en la fila 2 (margen superior visual)
  startCol: 2,       // Empezamos en la Columna B (margen izquierdo)
  maxGridWidth: 26,  // Ancho útil de columnas
  gapX: 1,           // 1 columna de separación horizontal (pasillo)
  gapY: 1            // 1 fila de separación vertical
});

/**
 * Calcula las coordenadas absolutas (row, col) para cada widget activo.
 * Implementa un sistema de reflujo (retorno de carro) basado en las columnas maxGridWidth.
 * Recibe configuración externa y aplica salvaguardas mediante programación pura (reduce).
 *
 * @param {Array} widgets - Array de objetos widget definidos en el catálogo.
 * @param {Object} config - Parámetros de la cuadrícula.
 * @return {Array} Array de widgets con las propiedades 'row' y 'col' asignadas.
 */
function calculateLayout(widgets, config = DEFAULT_LAYOUT_CONFIG) {
  let currentRow = config.startRow;
  let currentCol = config.startCol;
  let currentRowHeight = 0;

  return widgets.reduce((layout, widget) => {
    // 1. Filtrar widgets inactivos (condicionales)
    if (typeof widget.condition === "function" && !widget.condition()) return layout;

    // 2. Salvaguardas dimensionales (evitan NaN si el catálogo está mal configurado)
    const width = widget.width || 1;
    const height = widget.height || 1;
    const gapAfter = widget.gapAfter !== undefined ? widget.gapAfter : config.gapX;

    // Vía de excepción: Anclaje fijo absoluto
    if (widget.fixedRow) {
      layout.push(Object.assign({}, widget, { row: widget.fixedRow, col: config.startCol }));
      return layout;
    }

    // 3. Comprobar si cabe en la fila actual (Retorno de carro)
    const availableSpace = (config.startCol + config.maxGridWidth) - currentCol;
    if (width > availableSpace) {
      currentRow += currentRowHeight + config.gapY;
      currentCol = config.startCol;
      currentRowHeight = 0;
    }

    // 4. Clonar y asignar coordenadas absolutas
    layout.push(Object.assign({}, widget, { row: currentRow, col: currentCol }));

    // 5. Actualizar el estado del cursor
    currentCol += width + gapAfter;
    if (height > currentRowHeight) {
      currentRowHeight = height;
    }

    return layout;
  }, []);
}