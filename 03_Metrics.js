/**
 * 03_Metrics.js
 * Catálogo declarativo de métricas financieras para el Dashboard.
 * Define qué indicadores se muestran y cómo se calculan.
 */

const DASHBOARD_LAYOUT = Object.freeze({
  title: Object.freeze({ text: "Panel financiero", range: "A1:B1" }),
  table: Object.freeze({
    headers: ["Indicador", "Valor"],
    headerRow: 3,
    firstDataRow: 4,
    labelColumn: 1,
    valueColumn: 2,
    columnCount: 2
  })
});

/**
 * Enums lógicos para los formatos de las métricas.
 * Estos actúan como un puente semántico hacia el diccionario STYLES.
 */
const METRIC_FORMATS = Object.freeze({
  NUMBER: "number",
  DATE: "date"
});

/**
 * Definición de los KPIs financieros.
 * NOTA: Las fórmulas asumen que las hojas se llaman exactamente "Ventas", "Compras", "Gastos" y "Abonos".
 * Esto es seguro porque estas hojas están bloqueadas por el sistema.
 */
const DASHBOARD_METRICS = Object.freeze([
  Object.freeze({ id: "SALES_NET", label: "Ventas netas", formula: "=SUM(Ventas!G2:G)+SUM(Abonos!G2:G)", format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "PURCHASES", label: "Compras", formula: "=SUM(Compras!G2:G)", format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "EXPENSES", label: "Gastos", formula: "=SUM(Gastos!G2:G)", format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "OPERATING_RESULT", label: "Resultado operativo", formula: "=B4-B5-B6", format: METRIC_FORMATS.NUMBER }),

  // Nota: Asegúrate de que las celdas J2:J de tus hojas realmente contengan "SÍ" o "NO" (con tilde o sin tilde, según tu traductor).
  // En tu código zip, el traductor 11_Translators.js devuelve "SÍ" con tilde. He mantenido "SÍ" aquí.
  Object.freeze({ id: "COLLECTIONS", label: "Cobros realizados", formula: '=SUMIF(Ventas!J2:J,"SÍ",Ventas!G2:G)+SUMIF(Abonos!J2:J,"SÍ",Abonos!G2:G)', format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "PAYMENTS", label: "Pagos realizados", formula: '=SUMIF(Compras!J2:J,"SÍ",Compras!G2:G)+SUMIF(Gastos!J2:J,"SÍ",Gastos!G2:G)', format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "CASH_FLOW", label: "Flujo de caja realizado", formula: "=B8-B9", format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "RECEIVABLES", label: "Pendiente de cobro", formula: '=SUMIF(Ventas!J2:J,"NO",Ventas!G2:G)', format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "PAYABLES", label: "Pendiente de pago", formula: '=SUMIF(Compras!J2:J,"NO",Compras!G2:G)+SUMIF(Gastos!J2:J,"NO",Gastos!G2:G)', format: METRIC_FORMATS.NUMBER }),
  Object.freeze({ id: "LAST_UPDATE", label: "Última actualización", formula: "=MAX(Ventas!C2:C;Compras!C2:C;Gastos!C2:C;Abonos!C2:C)", format: METRIC_FORMATS.DATE })
]);

/**
 * Función de autodiagnóstico (Quality Gate).
 * Verifica la integridad estructural del catálogo de métricas.
 * Debe ser llamada antes de intentar pintar el Dashboard (por ejemplo, en 50_Dashboard.js).
 *
 * @throws {Error} Si encuentra métricas mal definidas o IDs duplicados.
 * @returns {boolean} True si todas las validaciones pasan.
 */
function validateDashboardMetrics() {
  const ids = DASHBOARD_METRICS.map(metric => metric.id);
  const uniqueIds = new Set(ids);

  if (uniqueIds.size !== ids.length) {
    throw new Error("Configuración del Dashboard: Hay IDs de métricas duplicados.");
  }

  const invalidMetric = DASHBOARD_METRICS.find(metric => !metric.id || !metric.label || !metric.formula);
  if (invalidMetric) {
    throw new Error(`Configuración del Dashboard: La métrica con ID '${invalidMetric.id || "DESCONOCIDO"}' está incompleta. Debe declarar ID, etiqueta y fórmula.`);
  }

  return true;
}