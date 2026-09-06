/** Catálogo declarativo del Motor de Cálculo (Fórmulas Nativas) */
const ENGINE_METRICS = Object.freeze([
  Object.freeze({ id: "SALDO_ESTIMADO", label: "Saldo Disponible", formula: "=SUM(Bancos!C3:C)", format: "currency" }),
  Object.freeze({ id: "RUNWAY_MESES", label: "Autonomía (Meses)", formula: "=IFERROR(SUM(Bancos!C3:C)/(SUM(Gastos!E3:E)/3), 0)", format: "number" }),
  Object.freeze({ id: "TOTAL_VENTAS", label: "Ventas Brutas (sin IVA)", formula: "=SUM(Ventas!E3:E)", format: "currency" }),
  Object.freeze({ id: "TOTAL_COMPRAS", label: "Total Comprado (Base)", formula: "=SUM(Compras!E3:E)", format: "currency" }),
  Object.freeze({ id: "TOTAL_GASTOS", label: "Total Gastado (Base)", formula: "=SUM(Gastos!E3:E)", format: "currency" }),
  Object.freeze({ id: "TOTAL_ABONOS", label: "Abonos a Clientes", formula: "=SUM(Abonos!E3:E)", format: "currency" }),
  Object.freeze({ id: "VENTAS_NETAS", label: "Volumen de negocio Neto", formula: "=SUM(Ventas!E3:E) + SUM(Abonos!E3:E)", format: "currency" }),
  Object.freeze({ id: "RESULTADO_OPERATIVO", label: "Resultado Operativo", formula: "=(SUM(Ventas!E3:E) + SUM(Abonos!E3:E)) - SUM(Compras!E3:E) - SUM(Gastos!E3:E)", format: "currency" }),
  Object.freeze({ id: "FLUJO_COBROS", label: "(+) Cobrado de Clientes", formula: '=SUMIFS(Ventas!G3:G, Ventas!J3:J, "SÍ") + SUMIFS(Abonos!G3:G, Abonos!J3:J, "SÍ")', format: "currency" }),
  Object.freeze({ id: "FLUJO_PAGOS_PROV", label: "(-) Pagado a Proveedores", formula: '=SUMIFS(Compras!G3:G, Compras!J3:J, "SÍ")', format: "currency" }),
  Object.freeze({ id: "FLUJO_PAGOS_GASTOS", label: "(-) Pagado en Gastos", formula: '=SUMIFS(Gastos!G3:G, Gastos!J3:J, "SÍ")', format: "currency" })
]);
