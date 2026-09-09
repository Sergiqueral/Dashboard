/**
 * 03_Engine.js
 * Nivel: Capa de Dominio (Configuración y Modelos)
 * Responsabilidad: Catálogo declarativo del Motor de Cálculo (Fórmulas Nativas US English).
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const Engine = (function() {
  const METRICS = Object.freeze([
    // ==========================================================================
    // BLOQUE 1: SALDOS Y LIQUIDEZ (Bancos y Caja)
    // ==========================================================================
    Object.freeze({ id: "SALDO_BANCARIO", label: "Saldo Bancario Actual", formula: "=SUM(Bancos!C2:C)", format: "currency" }),
    Object.freeze({ id: "CAJA_TEORICA", label: "Caja Teórica (Calculada)", formula: "=SALDO_BANCARIO + SUM('Ajustes de Saldo'!C2:C) + VENTAS_COBRADAS_TOTAL + ABONOS_COBRADOS_TOTAL - COMPRAS_PAGADAS_TOTAL - GASTOS_PAGADOS_TOTAL", format: "currency" }),
    Object.freeze({ id: "CAJA_DISPONIBLE", label: "Caja Disponible Real", formula: "=CAJA_TEORICA - MAX(0, IVA_NETO)", format: "currency" }),
    Object.freeze({ id: "RUNWAY_MESES", label: "Autonomía de Caja (Meses)", formula: "=IFERROR(CAJA_DISPONIBLE / (TOTAL_GASTOS / 3), 0)", format: "number" }),
    Object.freeze({ id: "DESCUADRE_CAJA", label: "Descuadre vs Bancos", formula: "=SALDO_BANCARIO - CAJA_TEORICA", format: "currency" }),

    // ==========================================================================
    // BLOQUE 2: RENTABILIDAD Y SALUD DEL NEGOCIO
    // ==========================================================================
    Object.freeze({ id: "VENTAS_NETAS", label: "Ventas Netas", formula: "=SUM(Ventas!E3:E) + SUM(Abonos!E3:E)", format: "currency" }),
    Object.freeze({ id: "RESULTADO_OPERATIVO", label: "Resultado Operativo (EBITDA)", formula: "=SUM(Ventas!E3:E) + SUM(Abonos!E3:E) - SUM(Compras!E3:E) - SUM(Gastos!E3:E)", format: "currency" }),
    Object.freeze({ id: "MARGEN_OPERATIVO", label: "Margen Operativo (%)", formula: "=IFERROR((SUM(Ventas!E3:E) + SUM(Abonos!E3:E) - SUM(Compras!E3:E) - SUM(Gastos!E3:E)) / (SUM(Ventas!E3:E) + SUM(Abonos!E3:E)), 0)", format: "percentage" }),
    Object.freeze({ id: "FLUJO_CAJA", label: "Flujo de Caja Real", formula: "=VENTAS_COBRADAS_TOTAL + ABONOS_COBRADOS_TOTAL - COMPRAS_PAGADAS_TOTAL - GASTOS_PAGADOS_TOTAL", format: "currency" }),

    // ==========================================================================
    // BLOQUE 3: CAPITAL CIRCULANTE (Cuentas por Cobrar y Pagar)
    // ==========================================================================
    Object.freeze({ id: "POSICION_NETA", label: "Posición Pendiente Neta", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "NO") + SUMIFS(Abonos!G3:G, Abonos!J3:J, "NO") - SUMIFS(Compras!G3:G, Compras!J3:J, "NO") - SUMIFS(Gastos!G3:G, Gastos!J3:J, "NO")', format: "currency" }),
    Object.freeze({ id: "PENDIENTE_COBRO", label: "Pendiente de Cobro", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "NO") + SUMIFS(Abonos!G3:G, Abonos!J3:J, "NO")', format: "currency" }),
    Object.freeze({ id: "PENDIENTE_PAGO", label: "Pendiente de Pago", formula: '=SUMIFS(Compras!G3:G, Compras!J3:J, "NO") + SUMIFS(Gastos!G3:G, Gastos!J3:J, "NO")', format: "currency" }),
    Object.freeze({ id: "MOROSIDAD_CLIENTES", label: "Deuda Vencida (Morosos)", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "NO", Ventas!I3:I, "<"&TODAY())', format: "currency" }),
    Object.freeze({ id: "RATIO_MOROSIDAD", label: "Ratio de Morosidad", formula: "=IFERROR(MOROSIDAD_CLIENTES / PENDIENTE_COBRO, 0)", format: "percentage" }),

    // ==========================================================================
    // BLOQUE 4: IMPUESTOS Y OBLIGACIONES
    // ==========================================================================
    Object.freeze({ id: "IVA_NETO", label: "Saldo IVA (Trimestre)", formula: "=(SUM(Ventas!F3:F) + SUM(Abonos!F3:F)) - SUM(Compras!F3:F)", format: "currency" }),

    // ==========================================================================
    // BLOQUE 5: MÉTRICAS BASE INTERNAS (No visibles en Dashboard, usadas para cálculos)
    // ==========================================================================
    Object.freeze({ id: "VENTAS_COBRADAS_BASE", label: "Ventas Cobradas (Base)", formula: '=SUMIFS(Ventas!E3:E, Ventas!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "COMPRAS_PAGADAS_BASE", label: "Compras Pagadas (Base)", formula: '=SUMIFS(Compras!E3:E, Compras!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "ABONOS_COBRADOS_BASE", label: "Abonos Cobrados (Base)", formula: '=SUMIFS(Abonos!E3:E, Abonos!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "GASTOS_PAGADOS_BASE", label: "Gastos Pagados (Base)", formula: '=SUMIFS(Gastos!E3:E, Gastos!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "VENTAS_COBRADAS_TOTAL", label: "Ventas Cobradas (Total)", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "COMPRAS_PAGADAS_TOTAL", label: "Compras Pagadas (Total)", formula: '=SUMIFS(Compras!G3:G, Compras!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "ABONOS_COBRADOS_TOTAL", label: "Abonos Cobrados (Total)", formula: '=SUMIFS(Abonos!G3:G, Abonos!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "GASTOS_PAGADOS_TOTAL", label: "Gastos Pagados (Total)", formula: '=SUMIFS(Gastos!G3:G, Gastos!J3:J, "SÍ")', format: "currency" }),
    Object.freeze({ id: "PAGADO_TOTAL", label: "Pagado (Total)", formula: "=COMPRAS_PAGADAS_TOTAL + GASTOS_PAGADOS_TOTAL", format: "currency" }),
    Object.freeze({ id: "TOTAL_COMPRAS", label: "Total Comprado (Base)", formula: "=SUM(Compras!E3:E)", format: "currency" }),
    Object.freeze({ id: "TOTAL_GASTOS", label: "Total Gastado (Base)", formula: "=SUM(Gastos!E3:E)", format: "currency" })
  ]);

  // Exponemos la API protegida del motor
  return Object.freeze({
    metrics: METRICS,

    /**
     * Busca la definición de una métrica por su ID (ej. "SALDO_BANCARIO")
     * @param {string} id - El identificador de la métrica
     * @return {Object|undefined} La métrica encontrada o undefined
     */
    getById: (id) => METRICS.find(metric => metric.id === id)
  });
})();