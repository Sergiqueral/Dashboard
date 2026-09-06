/** Catálogo declarativo de métricas derivadas del . */
const DASHBOARD_LAYOUT = Object.freeze({
  title: Object.freeze({ text: "Panel financiero", range: "A1:B1" }),
  table: Object.freeze({ headers: ["Indicador", "Valor"], headerRow: 3, firstDataRow: 4, labelColumn: 1, valueColumn: 2, columnCount: 2 })
});

const MVP_METRICS = Object.freeze([
  { id: "SALES_NET", label: "Ventas netas", formula: "=SUM(Ventas!G2:G)+SUM(Abonos!G2:G)", format: "number" },
  { id: "PURCHASES", label: "Compras", formula: "=SUM(Compras!G2:G)", format: "number" },
  { id: "EXPENSES", label: "Gastos", formula: "=SUM(Gastos!G2:G)", format: "number" },
  { id: "OPERATING_RESULT", label: "Resultado operativo", formula: "=B4-B5-B6", format: "number" },
  { id: "COLLECTIONS", label: "Cobros realizados", formula: '=SUMIF(Ventas!J2:J,"SÍ",Ventas!G2:G)+SUMIF(Abonos!J2:J,"SÍ",Abonos!G2:G)', format: "number" },
  { id: "PAYMENTS", label: "Pagos realizados", formula: '=SUMIF(Compras!J2:J,"SÍ",Compras!G2:G)+SUMIF(Gastos!J2:J,"SÍ",Gastos!G2:G)', format: "number" },
  { id: "CASH_FLOW", label: "Flujo de caja realizado", formula: "=B8-B9", format: "number" },
  { id: "RECEIVABLES", label: "Pendiente de cobro", formula: '=SUMIF(Ventas!J2:J,"NO",Ventas!G2:G)', format: "number" },
  { id: "PAYABLES", label: "Pendiente de pago", formula: '=SUMIF(Compras!J2:J,"NO",Compras!G2:G)+SUMIF(Gastos!J2:J,"NO",Gastos!G2:G)', format: "number" },
  { id: "LAST_UPDATE", label: "Última actualización", formula: "=MAX(Ventas!C2:C;Compras!C2:C;Gastos!C2:C;Abonos!C2:C)", format: "date" }
]);

function validateMvpMetrics() {
  const ids = MVP_METRICS.map(metric => metric.id);
  if (new Set(ids).size !== ids.length) throw new Error("Hay IDs de métricas  duplicados.");
  if (MVP_METRICS.some(metric => !metric.id || !metric.label || !metric.formula)) {
    throw new Error("Todas las métricas  deben declarar ID, etiqueta y fórmula.");
  }
  return true;
}
