/**
 * 03_Engine.js
 * Catálogo declarativo del Motor de Cálculo (Fórmulas Nativas US English)
 */
const ENGINE_METRICS = Object.freeze([
  Object.freeze({ id: "SALDO_BANCARIO", label: "Saldo Bancario Actual", formula: "=SUM(Bancos!C3:C)", format: "currency" }),
  Object.freeze({ id: "IVA_NETO", label: "IVA Estimado (Trimestre)", formula: "=MAX(0, (SUM(Ventas!F3:F) + SUM(Abonos!F3:F)) - SUM(Compras!F3:F))", format: "currency" }),
  Object.freeze({ id: "CAJA_DISPONIBLE", label: "Caja Disponible Real", formula: "=SUM(Bancos!C3:C) - MAX(0, (SUM(Ventas!F3:F) + SUM(Abonos!F3:F)) - SUM(Compras!F3:F))", format: "currency" }),
  Object.freeze({ id: "RUNWAY_MESES", label: "Autonomía de Caja (Meses)", formula: "=IFERROR((SUM(Bancos!C3:C) - MAX(0, (SUM(Ventas!F3:F) + SUM(Abonos!F3:F)) - SUM(Compras!F3:F))) / (SUM(Gastos!E3:E)/3), 0)", format: "number" }),
  Object.freeze({ id: "POSICION_NETA", label: "Posición Pendiente Neta", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "NO") + SUMIFS(Abonos!G3:G, Abonos!J3:J, "NO") - SUMIFS(Compras!G3:G, Compras!J3:J, "NO") - SUMIFS(Gastos!G3:G, Gastos!J3:J, "NO")', format: "currency" }),
  Object.freeze({ id: "VENTAS_NETAS", label: "Ventas Netas", formula: "=SUM(Ventas!E3:E) + SUM(Abonos!E3:E)", format: "currency" }),
  Object.freeze({ id: "RESULTADO_OPERATIVO", label: "Resultado Operativo", formula: "=SUM(Ventas!E3:E) + SUM(Abonos!E3:E) - SUM(Compras!E3:E) - SUM(Gastos!E3:E)", format: "currency" }),
  Object.freeze({ id: "MARGEN_OPERATIVO", label: "Margen Operativo (%)", formula: "=IFERROR((SUM(Ventas!E3:E) + SUM(Abonos!E3:E) - SUM(Compras!E3:E) - SUM(Gastos!E3:E)) / (SUM(Ventas!E3:E) + SUM(Abonos!E3:E)), 0)", format: "percentage" }),
  Object.freeze({ id: "FLUJO_CAJA", label: "Flujo de Caja Real", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "SÍ") + SUMIFS(Abonos!G3:G, Abonos!J3:J, "SÍ") - SUMIFS(Compras!G3:G, Compras!J3:J, "SÍ") - SUMIFS(Gastos!G3:G, Gastos!J3:J, "SÍ")', format: "currency" }),
  Object.freeze({ id: "TOTAL_COMPRAS", label: "Total Comprado (Base)", formula: "=SUM(Compras!E3:E)", format: "currency" }),
  Object.freeze({ id: "TOTAL_GASTOS", label: "Total Gastado (Base)", formula: "=SUM(Gastos!E3:E)", format: "currency" })
]);