/**
 * ============================================================================
 * 51_DashboardLayout.js
 * Nivel: Presentación (Configuración de Layout y Widgets)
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
    MATRIX_GRID: "MATRIX_GRID", // Matriz de datos en formato de cuadrícula
  });

  // 2. CATÁLOGO VISUAL: Estructura del Dashboard.
  // El motor de reflujo agrupará las tarjetas basándose en su 'width' (máx 24).
  const DASHBOARD_WIDGETS = Object.freeze([
    // ==========================================================================
    // CABECERA DEL DASHBOARD
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.LAST_SYNC,
      id: "widget_last_sync",
      section: "CABECERA DEL DASHBOARD",
      height: 1,
      fixedRow: 1,
    }),

    // ==========================================================================
    // SECCIÓN 1: LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "LIQUIDEZ",
      title: "LIQUIDEZ Y SOLVENCIA (SUPERVIVENCIA)",
      height: 1,
    }),

    // Control de desviación: Saldo Real vs Saldo Teórico (Descuadre tesorería). Bloque comparativo estándar (8x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_descuadre_tesoreria",
      section: "LIQUIDEZ",
      metricId: "DESCUADRE_TESORERIA",
      width: 8,
      height: 5,
      thresholdValue: 0,
      dangerThresholdValue: 0,
      title: "DESCUADRE DE TESORERÍA",
      components: [
        { metricId: "SALDO_BANCARIO", label: "Saldo Real (Bancos)" },
        { metricId: "FLUJO_CAJA", label: "Saldo Teórico (Cálculo)" },
      ],
      note: "Desviación entre el saldo bancario real (registro manual) y el saldo esperado según la operativa (cobros menos pagos y gastos). Idealmente debe ser cero.",
    }),

    // Control de previsión: Saldo Teórico vs Saldo Previsto (Proyección tesorería). Bloque comparativo estándar (8x5)
    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_proyeccion_tesoreria",
      section: "LIQUIDEZ",
      metricId: "POSICION_NETA",
      width: 8,
      height: 5,
      thresholdValue: 0,
      title: "PROYECCIÓN DE TESORERÍA",
      components: [
        { metricId: "FLUJO_CAJA", label: "Saldo Teórico (Cálculo)" },
        {
          metricId: "SALDO_TRAS_PENDIENTES",
          label: "Saldo Proyectado (Post-Pendientes)",
        },
      ],
      note: "Estimación de la liquidez final tras liquidar la totalidad de cobros y pagos que están actualmente pendientes. Muestra la posición neta de caja a corto plazo. (No incluye prestamos)",
    }),

    Object.freeze({
      type: WIDGET_TYPES.KPI_COMPARE,
      id: "widget_compare_posicion_comercial",
      section: "LIQUIDEZ",
      metricId: "POSICION_NETA",
      width: 8,
      height: 5,
      thresholdValue: 0,
      title: "POSICIÓN COMERCIAL NETA",
      components: [
        { metricId: "PENDIENTE_COBRO", label: "Cobros Pendientes (Clientes)" },
        { metricId: "PENDIENTE_PAGO", label: "Pagos Pendientes (Proveedores)" },
      ],
      note: "Balance del circulante comercial. Mide la diferencia entre los derechos de cobro y las obligaciones de pago, indicando si la empresa está financiando a sus clientes o es financiada por sus proveedores.",
    }),

    // Fila A: Tira de 5 KPIs estándar (4x3 cada uno, separados por 1 celda -> 24 columnas útiles)
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_saldo_bancario",
      section: "LIQUIDEZ",
      metricId: "SALDO_BANCARIO",
      width: 4,
      height: 3,
      note: "Suma de los saldos de las cuentas bancarias activas. Base bruta de tesorería.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_caja_disponible",
      section: "LIQUIDEZ",
      metricId: "CAJA_DISPONIBLE",
      width: 4,
      height: 3,
      dangerThresholdKey: "min_cash_protected",
      thresholdKey: "min_cash",
      note: "Tesorería real menos la reserva estimada para IVA, retenciones e Impuesto de Sociedades.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_runway_meses",
      section: "LIQUIDEZ",
      metricId: "RUNWAY_MESES",
      width: 4,
      height: 3,
      dangerThresholdValue: 0,
      thresholdKey: "security_reserve_months",
      note: "Meses que la caja disponible cubre al ritmo de consumo mensual promedio.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_cobertura_deudas",
      section: "LIQUIDEZ",
      metricId: "COBERTURA_DEUDAS",
      width: 4,
      height: 3,
      dangerThresholdValue: 0.75,
      thresholdValue: 1,
      note: "Tesorería más cobros pendientes dividido entre pagos pendientes (Test ácido).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_impuestos_pendientes",
      section: "LIQUIDEZ",
      metricId: "IMPUESTOS_PENDIENTES",
      width: 4,
      height: 3,
      invertColorLogic: true,
      thresholdKey: "alert_iva_threshold",
      note: "Reserva fiscal estimada acumulada (IVA neto + Retenciones IRPF + Sociedades). Pasivo no disponible.",
    }),

    // ==========================================================================
    // SECCIÓN 2: PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      title: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      height: 1,
    }),
    // Fila única: 5 KPIs estándar (4x3 cada uno -> 24 columnas útiles)
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_ventas_netas",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "VENTAS_NETAS",
      width: 4,
      height: 3,
      thresholdValue: 0,
      note: "Ingresos netos acumulados de ventas y abonos facturados.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_resultado_operativo",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "RESULTADO_OPERATIVO",
      width: 4,
      height: 3,
      thresholdValue: 0,
      note: "EBITDA: Resultado económico antes de financiación e impuestos (Criterio de devengo).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_margen_operativo",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "MARGEN_OPERATIVO",
      width: 4,
      height: 3,
      thresholdValue: 0.15,
      dangerThresholdValue: 0.05,
      note: "Margen operativo (EBITDA / Ventas Netas). Eficiencia de beneficio puro por euro facturado.",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_flujo_caja_mes",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "FLUJO_CAJA_MES",
      width: 4,
      height: 3,
      thresholdValue: 0,
      note: "Cobros menos pagos reales del mes en curso (Criterio de caja puro).",
    }),
    Object.freeze({
      type: WIDGET_TYPES.KPI_CARD,
      id: "widget_kpi_conversion_caja_mes",
      section: "PULSO DEL MES · DEVENGO VS CAJA Y RENTABILIDAD",
      metricId: "CONVERSION_CAJA_MES",
      width: 4,
      height: 3,
      dangerThresholdValue: 0.5,
      thresholdValue: 0.9,
      note: "Ratio de conversión de beneficio a caja (Flujo de Caja / EBITDA). Evalúa la calidad de cobro.",
    }),

    // ==========================================================================
    // SECCIÓN 3: ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT",
      title: "ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT",
      height: 1,
    }),
    // Fila A: Top Morosos (11 cols) + Top Próximos Pagos (11 cols) -> 11 + 1 gap + 11 = 23 cols
    Object.freeze({
      type: WIDGET_TYPES.DATA_LIST,
      id: "widget_list_morosos",
      section: "ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT",
      title: "Top 5 Clientes Morosos",
      sourceSheetKey: "sales",
      mode: "overdue",
      width: 11,
      height: 7,
      columns: [2, 3, 3, 3],
      rightDivider: true,
    }),
    Object.freeze({
      type: WIDGET_TYPES.DATA_LIST,
      id: "widget_list_proximos_pagos",
      section: "ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT",
      title: "Top 5 Próximos Pagos",
      sourceSheetKey: "purchases",
      mode: "upcoming",
      width: 11,
      height: 7,
      columns: [2, 3, 3, 3],
    }),

    // Fila B: Previsión Próximos Cobros (11 cols) + Calendario Fiscal AEAT & Reservas (11 cols)
    Object.freeze({
      type: WIDGET_TYPES.PAYMENT_FORECAST,
      id: "widget_forecast_cobros",
      section: "ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT",
      title: "Previsión de Cobros · Próximos 5 Ingresos",
      sourceSheetKeys: ["sales", "refunds"],
      width: 11,
      height: 7,
      columns: [3, 2, 3, 3],
      headers: ["Vencimiento", "Recibos", "Clientes", "Importe del Día"],
      columnTypes: ["date", "number", null, "currency"],
      rightDivider: true,
    }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      id: "widget_metrics_calendario_fiscal",
      section: "ACCIÓN INMEDIATA Y CALENDARIO FISCAL AEAT",
      title: "CALENDARIO FISCAL AEAT & RESERVAS",
      width: 11,
      height: 8,
      labelColumns: 7,
      rows: [
        {
          metricId: "DIAS_HASTA_CIERRE_TRIMESTRE",
          label: "Días hasta liquidación trimestral",
          note: "Días restantes para el próximo plazo legal ante la AEAT (20 abr, 20 jul, 20 oct, 30 ene).",
        },
        {
          metricId: "IVA_NETO",
          label: "Modelo 303 · IVA Neto Estimado",
          note: "IVA repercutido menos soportado corregido por prorrata de deducción.",
        },
        {
          metricId: "RETENCIONES_IRPF_TRIMESTRE",
          label: "Modelos 111 / 115 · Retenciones IRPF",
          note: "Retenciones practicadas de nóminas, profesionales y alquileres.",
        },
        {
          metricId: "PROVISION_SOCIEDADES",
          label: "Modelos 202 / 200 · Impuesto Sociedades",
          note: "Provisión acumulada de liquidación societaria / IRPF.",
        },
        {
          metricId: "IMPUESTOS_PENDIENTES",
          label: "Pasivo fiscal total acumulado",
          note: "Total de impuestos a transferir a la AEAT al cierre del trimestre.",
        },
        {
          metricId: "FONDO_IMPUESTOS_APARTADO",
          label: "Fondo fiscal en cuentas de reserva",
          note: "Saldo bancario disponible en cuentas clasificadas como Impuestos o Reserva.",
        },
        {
          metricId: "COBERTURA_RESERVA_FISCAL",
          label: "Blindaje de reserva fiscal",
          note: "Porcentaje de los impuestos trimestrales que ya están apartados en cuentas seguras (Objetivo: 100%).",
        },
      ],
    }),

    // ==========================================================================
    // SECCIÓN 4: DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      title: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      height: 1,
    }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      id: "widget_metrics_desglose_pagos",
      section: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      title: "DESGLOSE DE PAGOS EN EFECTIVO POR NATURALEZA",
      width: 11,
      height: 7,
      labelColumns: 7,
      rightDivider: true,
      rows: [
        {
          metricId: "COSTE_DIRECTO_SALIDAS_MES",
          label: "( – ) Costes Directos / COGS (Mes)",
          note: "Compras y consumibles directamente asociados a la venta o servicio.",
        },
        {
          metricId: "GASTOS_FUNCIONAMIENTO_SALIDAS_MES",
          label: "( – ) Gastos de Funcionamiento / OPEX (Mes)",
          note: "Alquiler, seguros, gestoría, suscripciones tecnológicas, suministros y servicios exteriores.",
        },
        {
          metricId: "NOMINAS_MES",
          label: "( – ) Coste de Personal y Seguridad Social",
          note: "Nóminas brutas más cuota empresarial de Seguridad Social del equipo activo.",
        },
        {
          metricId: "GASTOS_ADICIONALES_SALIDAS_MES",
          label: "( – ) Gastos Adicionales (Financiación e Impuestos)",
          note: "Costes financieros de préstamos y prorrata mensual de la reserva fiscal.",
        },
        {
          metricId: "PAGOS_TOTALES_MES",
          label: "TOTAL PAGOS EN EFECTIVO (Mes)",
          note: "Suma consolidada de salidas de tesorería del mes.",
        },
        {
          metricId: "FLUJO_CAJA_MES",
          label: "CAMBIO NETO DE EFECTIVO (Mes)",
          note: "Recibos en efectivo menos pagos en efectivo del mes (Criterio de caja puro).",
        },
      ],
    }),
    Object.freeze({
      type: WIDGET_TYPES.METRIC_LIST,
      id: "widget_metrics_flujos_actividad",
      section: "DESGLOSE DE SALIDAS DE CAJA Y ACTIVIDAD",
      title: "FLUJOS POR ACTIVIDAD Y CIRCULANTE",
      width: 11,
      height: 7,
      labelColumns: 7,
      rows: [
        {
          metricId: "FCO",
          label: "Flujo de Caja Operativo (FCO)",
          note: "Efectivo generado por la actividad económica principal.",
        },
        {
          metricId: "FCI",
          label: "Flujo de Caja de Inversión (FCI)",
          note: "Movimientos derivados de adquisición o venta de activos e inversiones.",
        },
        {
          metricId: "FCF",
          label: "Flujo de Caja Financiero (FCF)",
          note: "Entradas y salidas por préstamos, pólizas o aportaciones/retiros de socios.",
        },
        {
          metricId: "FCL",
          label: "Flujo de Caja Libre (FCL)",
          note: "FCO + FCI: Caja disponible libremente para amortizar deuda o distribuir a socios.",
        },
        {
          metricId: "COBERTURA_ESTRUCTURA",
          label: "Cobertura de Coste Fijo con Recurrente",
          note: "Porcentaje de los costes fijos cubiertos por contratos o ingresos recurrentes.",
        },
        {
          metricId: "RATIO_MOROSIDAD",
          label: "Ratio de Morosidad de Clientes",
          note: "Porcentaje del total pendiente de cobro que ya ha superado la fecha de vencimiento.",
        },
      ],
    }),

    // ==========================================================================
    // SECCIÓN 5: PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)
    // ==========================================================================
    Object.freeze({
      type: WIDGET_TYPES.SECTION_TITLE,
      sectionId: "PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)",
      title: "PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)",
      height: 1,
    }),
    Object.freeze({
      type: WIDGET_TYPES.MATRIX_GRID,
      id: "widget_matrix_cashflow",
      section: "PROYECCIÓN Y TESORERÍA (CASHFLOW MATRICIAL)",
      title:
        "PLAN DE TESORERÍA ANUAL · Real hasta hoy · Previsión a 12 meses vista",
      height: 6,
      labelWidth: 4,
      totalWidth: 2,
      timeAxis: { months: 12 },
      rows: [
        {
          label: "(+) Recibos de efectivo (Cobros)",
          sourceId: "MATRIX_COBROS",
        },
        { label: "(-) Pagos de efectivo (Salidas)", sourceId: "MATRIX_PAGOS" },
        {
          label: "(+) Posición inicial de efectivo",
          sourceId: "MATRIX_SALDO_ANTERIOR",
          totalMode: "first",
          divider: true,
        },
        {
          label: "(=) Posición de efectivo al final del mes",
          sourceId: "MATRIX_SALDO",
          totalMode: "last",
          isSum: true,
        },
      ],
    }),
  ]);

  // 2B. REGLAS ESTRUCTURALES POR TIPO
  // Los divisores de sección y los widgets de ancho completo siempre comienzan en la
  // columna inicial (rompen la fila en curso) y se estiran al ancho útil del lienzo.
  // Cada widget puede sobreescribirlas declarando sus propios breakBefore/stretch.
  const TYPE_LAYOUT_RULES = Object.freeze({
    [WIDGET_TYPES.SECTION_TITLE]: Object.freeze({
      breakBefore: true,
      stretch: true,
    }),
    [WIDGET_TYPES.LAST_SYNC]: Object.freeze({ stretch: true }),
    [WIDGET_TYPES.MATRIX_GRID]: Object.freeze({
      breakBefore: true,
      stretch: true,
    }),
  });

  // 3. CONFIGURACIÓN DEL MOTOR DE REFLUJO
  const DEFAULT_LAYOUT_CONFIG = Object.freeze({
    startRow: 2, // Empezamos en la fila 2 (margen superior visual)
    startCol: 2, // Empezamos en la Columna B (margen izquierdo)
    maxGridWidth: 24, // Ancho útil = columnas totales (26) menos los 2 márgenes laterales
    gapX: 1, // 1 celda de separación horizontal entre widgets de la misma fila
    gapY: 1, // 1 celda de separación vertical entre filas de widgets
  });

  /**
   * Construye la configuración del reflujo para un lienzo con el nº total de columnas indicado.
   * El ancho útil descuenta siempre las dos columnas de margen (izquierda y derecha).
   * @param {number} totalColumns - Columnas totales de la hoja Dashboard (se acota entre 16 y 40).
   * @return {Object} Configuración lista para calculateLayout.
   */
  function buildLayoutConfig(totalColumns) {
    const columns = Math.max(
      16,
      Math.min(40, Math.round(Number(totalColumns) || 26)),
    );
    return Object.freeze(
      Object.assign({}, DEFAULT_LAYOUT_CONFIG, { maxGridWidth: columns - 2 }),
    );
  }

  /**
   * Verifica la visibilidad de un widget leyendo su configuración de Ajustes (o valor por defecto).
   */
  function isWidgetVisible_(widget, settings) {
    if (typeof widget.condition === "function" && !widget.condition())
      return false;
    if (widget.id && settings && settings[widget.id] !== undefined) {
      const val = settings[widget.id];
      if (typeof val === "boolean") return val;
      const strVal = String(val).trim().toUpperCase();
      if (["OCULTO", "NO", "FALSE", "0"].includes(strVal)) return false;
      if (["VISIBLE", "SÍ", "SI", "TRUE", "1"].includes(strVal)) return true;
    }
    return true; // Por defecto visible
  }

  /**
   * Retorna los widgets activos, eliminando títulos de sección si todos sus widgets están ocultos.
   */
  function filterActiveWidgets_(widgets, settings) {
    const activeSections = new Set();
    widgets.forEach((widget) => {
      if (widget.type !== WIDGET_TYPES.SECTION_TITLE && widget.section) {
        if (isWidgetVisible_(widget, settings)) {
          activeSections.add(widget.section);
        }
      }
    });

    return widgets.filter((widget) => {
      if (widget.type === WIDGET_TYPES.SECTION_TITLE) {
        return activeSections.has(widget.sectionId);
      }
      return isWidgetVisible_(widget, settings);
    });
  }

  /**
   * Calcula las coordenadas absolutas (row, col) para cada widget activo.
   * Implementa un sistema de reflujo (retorno de carro) basado en las columnas maxGridWidth.
   * Recibe configuración externa y aplica salvaguardas mediante programación pura (reduce).
   *
   * @param {Array} widgets - Array de objetos widget definidos en el catálogo.
   * @param {Object} config - Parámetros de la cuadrícula.
   * @param {Object} settings - Mapa de valores de la hoja Ajustes (opcional).
   * @return {Array} Array de widgets con las propiedades 'row' y 'col' asignadas.
   */
  function calculateLayout(
    widgets,
    config = DEFAULT_LAYOUT_CONFIG,
    settings = {},
  ) {
    let currentRow = config.startRow;
    let currentCol = config.startCol;
    let currentRowHeight = 0;

    const activeWidgets = filterActiveWidgets_(widgets, settings);

    return activeWidgets.reduce((layout, widget) => {
      // 2. Reglas estructurales: las del tipo, con posible override declarado en el widget
      const rules = TYPE_LAYOUT_RULES[widget.type] || {};
      const breakBefore =
        widget.breakBefore !== undefined
          ? widget.breakBefore === true
          : rules.breakBefore === true;
      const stretch =
        widget.stretch !== undefined
          ? widget.stretch === true
          : rules.stretch === true;

      // 3. Salvaguardas dimensionales (evitan NaN si el catálogo está mal configurado)
      // Los widgets "stretch" ocupan todo el ancho útil; el resto se acota a ese ancho.
      const width = stretch
        ? config.maxGridWidth
        : Math.min(widget.width || 1, config.maxGridWidth);
      const height = widget.height || 1;
      const gapAfter =
        widget.gapAfter !== undefined ? widget.gapAfter : config.gapX;

      // Vía de excepción: Anclaje fijo absoluto
      if (widget.fixedRow) {
        layout.push(
          Object.assign({}, widget, {
            row: widget.fixedRow,
            col: config.startCol,
            width,
          }),
        );
        return layout;
      }

      // 4. Retorno de carro: por salto estructural (divisor de sección) o por falta de espacio
      const availableSpace = config.startCol + config.maxGridWidth - currentCol;
      if (
        (breakBefore && currentCol !== config.startCol) ||
        width > availableSpace
      ) {
        currentRow += currentRowHeight + config.gapY;
        currentCol = config.startCol;
        currentRowHeight = 0;
      }

      // 5. Clonar y asignar coordenadas absolutas
      layout.push(
        Object.assign({}, widget, { row: currentRow, col: currentCol, width }),
      );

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
    buildLayoutConfig,
  });
})();
