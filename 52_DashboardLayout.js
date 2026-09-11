/**
 * ============================================================================
 * 52_DashboardLayout.js
 * Nivel: Presentación (Configuración de Layout)
 * Responsabilidad: Catálogo de Widgets y Motor de Reflujo (Flow Engine).
 * Patrón: Namespace (IIFE) para aislar las constantes y lógica del ámbito global.
 * ============================================================================
 */

const DashboardLayout = (function () {

  // 1. ENUMS: Prevención de errores tipográficos en los contratos.
  const WIDGET_TYPES = Object.freeze({
    LAST_SYNC: "LAST_SYNC", // Última sincronización del dashboard
    SECTION_TITLE: "SECTION_TITLE", // Título de sección del dashboard
    KPI_CARD: "KPI_CARD", // Tarjeta de indicador clave de rendimiento (KPI)
    KPI_COMPARE: "KPI_COMPARE", // Tarjeta KPI comparativa: 2+ métricas componentes en pequeño y el resultado en grande
    DATA_LIST: "DATA_LIST", // Lista de datos en formato tabular
    PAYMENT_FORECAST: "PAYMENT_FORECAST", // Documentos pendientes agrupados por día de vencimiento (previsión de cargos o ingresos)
    METRIC_LIST: "METRIC_LIST", // Lista de métricas del Engine (etiqueta + valor por fila)
    MATRIX_GRID: "MATRIX_GRID" // Matriz de datos en formato de cuadrícula
  });

  // 2. CATÁLOGO VISUAL: Estructura del Dashboard.
  // El motor de reflujo agrupará las tarjetas basándose en su 'width' (máx 24).
  const DASHBOARD_WIDGETS = Object.freeze([
    // ==========================================================================
    // CABECERA DEL DASHBOARD
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.LAST_SYNC, height: 1, fixedRow: 1 }),

    // ==========================================================================
    // SECCIÓN 1: LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)", height: 1 }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE, metricId: "POSICION_NETA", width: 8, height: 5, thresholdValue: 0,
      components: [
        { metricId: "SALDO_BANCARIO", label: "Saldo Real Tesorería" },
        { metricId: "SALDO_TRAS_PENDIENTES", label: "Saldo Tras Pendientes" }
      ],
      note: "Impacto neto de cobrar y pagar todos los documentos pendientes. Positivo = posición a favor; negativo = obligaciones netas."
    }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "CAJA_DISPONIBLE", width: 5, height: 3, dangerThresholdKey: "min_cash_protected", thresholdKey: "min_cash", note: "Tesorería real menos la reserva estimada para IVA, retenciones e Impuesto de Sociedades." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "LIQUIDEZ_TOTAL", width: 5, height: 3, dangerThresholdKey: "min_cash_protected", thresholdKey: "min_cash", note: "Caja disponible más el crédito no dispuesto indicado en Ajustes." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RUNWAY_MESES", width: 5, height: 3, dangerThresholdValue: 0, thresholdKey: "security_reserve_months", note: "Meses que la caja disponible cubre al consumo mensual: pagos reales de los últimos 90 días, gastos fijos operativos y nóminas." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "COBERTURA_DEUDAS", width: 5, height: 3, dangerThresholdValue: 0.75, thresholdValue: 1, note: "Tesorería más cobros pendientes dividido entre pagos pendientes. Un valor igual o superior al 100% cubre las obligaciones registradas." }),

    // ==========================================================================
    // SECCIÓN 2: SALUD DEL NEGOCIO Y RENTABILIDAD
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "SALUD DEL NEGOCIO Y RENTABILIDAD", height: 1 }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "VENTAS_NETAS", width: 6, height: 3, thresholdValue: 0, note: "Ingresos netos acumulados de ventas y abonos." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RESULTADO_OPERATIVO", width: 6, height: 3, thresholdValue: 0, note: "EBITDA: Resultado acumulado antes de financiación e impuestos." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "MARGEN_OPERATIVO", width: 6, height: 3, dangerThresholdValue: 0, thresholdKey: "margin_target", note: "Rentabilidad operativa frente al objetivo definido en Ajustes." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "FLUJO_CAJA_MES", width: 6, height: 3, thresholdValue: 0, note: "Cobros menos pagos reales cuya fecha de pago pertenece al mes actual." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "IMPUESTOS_PENDIENTES", width: 6, height: 3, invertColorLogic: true, thresholdKey: "alert_iva_threshold", note: "IVA a ingresar (neto de remanentes) + retenciones IRPF del trimestre (Modelo 111) + provisión de Impuesto de Sociedades. Resérvalo aparte: no es caja libre." }),

    // ==========================================================================
    // SECCIÓN 3: CAPITAL CIRCULANTE (DEUDAS Y COMPROMISOS)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "DEUDAS Y COMPROMISOS (CAPITAL CIRCULANTE)", height: 1 }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "PENDIENTE_COBRO", width: 6, height: 3, thresholdValue: 0, note: "Dinero total que los clientes nos deben (está vencido o no)." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "MOROSIDAD_CLIENTES", width: 6, height: 3, dangerThresholdValue: 1, thresholdValue: 0, invertColorLogic: true, note: "Facturas de clientes cuya fecha de vencimiento ya ha pasado." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RATIO_MOROSIDAD", width: 6, height: 3, dangerThresholdValue: 0.15, thresholdValue: 0.05, invertColorLogic: true, note: "Porcentaje de la deuda que ya está vencida (>15% requiere acción)." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "PENDIENTE_PAGO", width: 6, height: 3, thresholdValue: 0, note: "Obligaciones pendientes con proveedores y acreedores." }),

    // ==========================================================================
    // SECCIÓN 3A: ESTRUCTURA RECURRENTE (DATOS EDITABLES)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "ESTRUCTURA RECURRENTE (COMPROMISOS EDITABLES)", height: 1 }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "INGRESOS_FIJOS_MES_OPERATIVO", width: 6, height: 3, thresholdValue: 0, note: "Media mensual equivalente de los ingresos recurrentes operativos activos, incluyendo ciclos mensuales, bimestrales, trimestrales, anuales y bienales." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "GASTOS_FIJOS_MES_OPERATIVO", width: 6, height: 3, thresholdValue: 0, invertColorLogic: true, note: "Media mensual equivalente de los gastos fijos operativos activos." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "COSTE_ESTRUCTURA_MES", width: 6, height: 3, thresholdValue: 0, invertColorLogic: true, note: "Gastos fijos operativos más el coste mensual vigente del equipo." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "RESULTADO_RECURRENTE_MES", width: 6, height: 3, thresholdValue: 0, note: "Ingresos recurrentes operativos menos gastos fijos operativos y coste del equipo." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "COBERTURA_ESTRUCTURA", width: 6, height: 3, dangerThresholdValue: 0.75, thresholdValue: 1, note: "Porcentaje del coste fijo de estructura cubierto por ingresos recurrentes. El objetivo mínimo es 100%." }),

    // ==========================================================================
    // SECCIÓN 3B: FLUJO DE CAJA POR ACTIVIDAD (FCO / FCI / FCF / FCL)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "FLUJO DE CAJA POR ACTIVIDAD (FCO · FCI · FCF · FCL)", height: 1 }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "FCO", width: 6, height: 3, thresholdValue: 0, note: "Estimación mensual: cobros y pagos reales del mes, estructura recurrente operativa, nóminas y ajustes externos operativos." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "FCI", width: 6, height: 3, note: "Estimación mensual de ingresos, gastos y ajustes externos clasificados como Inversión." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "FCF", width: 6, height: 3, note: "Estimación mensual de préstamos, aportaciones, devoluciones y otros flujos clasificados como Financiación." }),
    Object.freeze({ type: WIDGET_TYPES.KPI_CARD, metricId: "FCL", width: 6, height: 3, thresholdValue: 0, note: "Flujo de Caja Libre (FCO + FCI): importe disponible libremente para repartir dividendos, reducir deuda o reinvertir en crecimiento." }),

    // ==========================================================================
    // SECCIÓN 4: ACCIÓN INMEDIATA (LISTAS DE DATOS)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "ACCIÓN INMEDIATA", height: 1 }),
    Object.freeze({ type: WIDGET_TYPES.DATA_LIST, title: "Top 5 Clientes Morosos", sourceSheetKey: "sales", mode: "overdue", width: 12, height: 7, columns: [2, 3, 3, 4], rightDivider: true }),
    Object.freeze({ type: WIDGET_TYPES.DATA_LIST, title: "Top 5 Próximos Pagos", sourceSheetKey: "purchases", mode: "upcoming", width: 12, height: 7, columns: [2, 3, 3, 4] }),
    Object.freeze({
      type: WIDGET_TYPES.PAYMENT_FORECAST,
      title: "Previsión de Cobros · Próximos 5 Ingresos",
      sourceSheetKeys: ["sales", "refunds"],
      width: 12, height: 7,
      columns: [3, 2, 4, 3],
      headers: ["Vencimiento", "Recibos", "Clientes", "Importe del Día"],
      columnTypes: ["date", "number", null, "currency"],
      rightDivider: true
    }),
    Object.freeze({
      type: WIDGET_TYPES.PAYMENT_FORECAST,
      title: "Previsión de Pagos · Próximos 5 Cargos",
      sourceSheetKeys: ["purchases", "expenses"],
      width: 12, height: 7,
      columns: [3, 2, 4, 3],
      headers: ["Vencimiento", "Recibos", "Proveedores", "Importe del Día"],
      columnTypes: ["date", "number", null, "currency"]
    }),

    // ==========================================================================
    // SECCIÓN 4B: PULSO DEL MES (FLUJO DE CAJA Y LIQUIDEZ)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "PULSO DEL MES · FLUJO DE CAJA Y LIQUIDEZ", height: 1 }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      title: "FLUJO DE CAJA · Mes actual",
      width: 12, height: 9, labelColumns: 8, rightDivider: true,
      rows: [
        { metricId: "COBROS_CLIENTES_MES", label: "Cobros de Clientes · Mes", note: "Total cobrado de clientes (ventas + abonos) con fecha de pago dentro del mes actual." },
        { metricId: "PAGOS_REALIZADOS_MES", label: "Pagos Realizados · Mes", note: "Total pagado (compras + gastos) con fecha de pago dentro del mes actual." },
        { metricId: "FLUJO_CAJA_MES", label: "Flujo de Caja · Mes Actual", note: "Cobros del mes menos pagos del mes." },
        { metricId: "RESULTADO_OPERATIVO_MES", label: "Resultado Operativo · Mes", note: "Beneficio por devengo: ventas y abonos menos compras y gastos con fecha de documento en el mes actual." },
        { metricId: "AJUSTE_EXISTENCIAS_MES", label: "Variación de Existencias · Mes", note: "Ajustes de inventario con fecha de cierre dentro del mes actual; positivos aumentan el resultado y negativos lo reducen." },
        { metricId: "MARGEN_OPERATIVO_MES", label: "Margen Operativo · Mes", note: "Resultado operativo del mes dividido entre las ventas netas del mes." },
        { metricId: "CONVERSION_CAJA_MES", label: "Conversión de beneficio a caja", note: "Qué parte del beneficio del mes se ha convertido en caja real (Flujo de Caja / Resultado Operativo)." },
        { metricId: "PUNTO_MUERTO_VENTAS", label: "Punto muerto · Ventas mínimas", note: "Ventas mensuales mínimas para cubrir gastos fijos operativos y nóminas con el margen actual." }
      ]
    }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      title: "LIQUIDEZ Y SOLVENCIA · Colchón, deuda y vencimientos",
      width: 12, height: 9, labelColumns: 8,
      rows: [
        { metricId: "SALDO_BANCARIO", label: "Saldo de Tesorería Actual", note: "Suma de los saldos de las cuentas activas de la hoja Bancos: bancos, cajas físicas, pasarelas de pago y tarjetas (en negativo)." },
        { metricId: "SALDO_TRAS_PENDIENTES", label: "Saldo Tras Pendientes", note: "Saldo bancario si se cobrara y pagara hoy todo lo pendiente." },
        { metricId: "COBROS_CLIENTES_MES", label: "Cobros de Clientes · Mes", note: "Total cobrado de clientes (ventas + abonos) con fecha de pago dentro del mes actual." },
        { metricId: "PAGOS_REALIZADOS_MES", label: "Pagos Realizados · Mes", note: "Total pagado (compras + gastos) con fecha de pago dentro del mes actual." },
        { metricId: "FLUJO_CAJA_MES", label: "Flujo de Caja · Mes Actual", note: "Cobros del mes menos pagos del mes." },
        { metricId: "RUNWAY_MESES", label: "Autonomía de Caja (Meses)", note: "Meses que la caja disponible cubre al ritmo de gasto real (compras/gastos de los últimos 90 días + fijos + nóminas)." },
        { metricId: "IMPUESTOS_PENDIENTES", label: "Reserva Fiscal Estimada", note: "IVA, retenciones e Impuesto de Sociedades estimados con los parámetros de Ajustes." },
        { metricId: "POSICION_NETA", label: "Posición Pendiente Neta", note: "Cobros pendientes menos pagos pendientes. Positivo = a nuestro favor." }
      ]
    }),

    // ==========================================================================
    // SECCIÓN 5: PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)
    // ==========================================================================
    Object.freeze({ type: WIDGET_TYPES.SECTION_TITLE, title: "PROYECCIÓN Y TESORERÍA (CASHFLOW)", height: 1 }),
    Object.freeze({
      type: WIDGET_TYPES.MATRIX_GRID,
      title: "HISTÓRICO Y PROYECCIÓN (5 meses atrás + actual + 4 meses adelante)",

      height: 11,
      labelWidth: 4, // 4 columnas para los títulos de la izquierda
      timeAxis: { pastMonths: 5, futureMonths: 4 }, // 10 meses en total * 2 columnas c/u = 20 columnas
      rows: [
        { label: "(+) Entradas Totales del Mes", sourceId: "MATRIX_COBROS", divider: false },
        { label: "(-) Salidas Totales del Mes", sourceId: "MATRIX_PAGOS", divider: true },
        { label: "(=) Variación Total de Caja", sourceId: "MATRIX_FLUJO_NETO", isSum: true, divider: false },
        { label: "(+) Saldo Acumulado Estimado", sourceId: "MATRIX_SALDO", divider: true },
        { label: "(=) Beneficio del Mes (Devengo)", sourceId: "MATRIX_BENEFICIO", divider: true },
        { label: "FCO · Flujo de Caja Operativo", sourceId: "MATRIX_FCO", divider: false },
        { label: "FCI · Flujo de Caja de Inversión", sourceId: "MATRIX_FCI", divider: false },
        { label: "FCF · Flujo de Caja de Financiación", sourceId: "MATRIX_FCF", divider: true },
        { label: "FCL · Flujo de Caja Libre (FCO+FCI)", sourceId: "MATRIX_FCL", isSum: true, divider: false }
      ]
    })
  ]);

  // 2B. REGLAS ESTRUCTURALES POR TIPO
  // Los divisores de sección y los widgets de ancho completo siempre comienzan en la
  // columna inicial (rompen la fila en curso) y se estiran al ancho útil del lienzo.
  // Cada widget puede sobreescribirlas declarando sus propios breakBefore/stretch.
  const TYPE_LAYOUT_RULES = Object.freeze({
    [WIDGET_TYPES.SECTION_TITLE]: Object.freeze({ breakBefore: true, stretch: true }),
    [WIDGET_TYPES.LAST_SYNC]: Object.freeze({ stretch: true }),
    [WIDGET_TYPES.MATRIX_GRID]: Object.freeze({ breakBefore: true, stretch: true })
  });

  // 3. CONFIGURACIÓN DEL MOTOR DE REFLUJO
  const DEFAULT_LAYOUT_CONFIG = Object.freeze({
    startRow: 2,       // Empezamos en la fila 2 (margen superior visual)
    startCol: 2,       // Empezamos en la Columna B (margen izquierdo)
    maxGridWidth: 24,  // Ancho útil = columnas totales (26) menos los 2 márgenes laterales
    gapX: 1,           // 1 columna de separación horizontal (pasillo)
    gapY: 1            // 1 fila de separación vertical
  });

  /**
   * Construye la configuración del reflujo para un lienzo con el nº total de columnas indicado.
   * El ancho útil descuenta siempre las dos columnas de margen (izquierda y derecha).
   * @param {number} totalColumns - Columnas totales de la hoja Dashboard (se acota entre 16 y 40).
   * @return {Object} Configuración lista para calculateLayout.
   */
  function buildLayoutConfig(totalColumns) {
    const columns = Math.max(16, Math.min(40, Math.round(Number(totalColumns) || 26)));
    return Object.freeze(Object.assign({}, DEFAULT_LAYOUT_CONFIG, { maxGridWidth: columns - 2 }));
  }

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

      // 2. Reglas estructurales: las del tipo, con posible override declarado en el widget
      const rules = TYPE_LAYOUT_RULES[widget.type] || {};
      const breakBefore = widget.breakBefore !== undefined ? widget.breakBefore === true : rules.breakBefore === true;
      const stretch = widget.stretch !== undefined ? widget.stretch === true : rules.stretch === true;

      // 3. Salvaguardas dimensionales (evitan NaN si el catálogo está mal configurado)
      // Los widgets "stretch" ocupan todo el ancho útil; el resto se acota a ese ancho.
      const width = stretch ? config.maxGridWidth : Math.min(widget.width || 1, config.maxGridWidth);
      const height = widget.height || 1;
      const gapAfter = widget.gapAfter !== undefined ? widget.gapAfter : config.gapX;

      // Vía de excepción: Anclaje fijo absoluto
      if (widget.fixedRow) {
        layout.push(Object.assign({}, widget, { row: widget.fixedRow, col: config.startCol, width }));
        return layout;
      }

      // 4. Retorno de carro: por salto estructural (divisor de sección) o por falta de espacio
      const availableSpace = (config.startCol + config.maxGridWidth) - currentCol;
      if ((breakBefore && currentCol !== config.startCol) || width > availableSpace) {
        currentRow += currentRowHeight + config.gapY;
        currentCol = config.startCol;
        currentRowHeight = 0;
      }

      // 5. Clonar y asignar coordenadas absolutas
      layout.push(Object.assign({}, widget, { row: currentRow, col: currentCol, width }));

      // 6. Actualizar el estado del cursor
      currentCol += width + gapAfter;
      if (height > currentRowHeight) {
        currentRowHeight = height;
      }

      return layout;
    }, []);
  }

  // Revelamos únicamente la API pública del Layout
  return Object.freeze({
    types: WIDGET_TYPES,
    widgets: DASHBOARD_WIDGETS,
    calculateLayout,
    buildLayoutConfig
  });
})();