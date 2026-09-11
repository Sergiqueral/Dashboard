/**
 * 21_SystemCatalog.js
 * Nivel: Configuración y Metadatos
 * Responsabilidad: Catálogos declarativos de datos y perfiles del sistema.
 * Patrón: Namespace (IIFE) para aislar la configuración del ámbito global.
 */

const SystemDefinitions = (function () {

  // Resolutor de dependencias para los estilos (Conecta con 02_Styles.js)
  const formatTokens = Styles.format;
  const tabColorsTokens = Styles.tabColors;

  const DATA_SHEET_FORMATS = Object.freeze([
    Object.freeze({ headers: ["Fecha documento", "Fecha pago", "Vencimiento"], type: "DATE", pattern: formatTokens.date }),
    Object.freeze({ headers: ["Base", "IVA", "Total"], type: "NUMBER", pattern: formatTokens.number })
  ]);

  const SYSTEM_HEADER_TEMPLATES = Object.freeze({
    none: Object.freeze({ headerRows: 0, dataStartRow: 1, frozenRows: 0, filter: false, colorFromTab: false }),
    table: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: true, colorFromTab: true }),
    database: Object.freeze({ headerRows: 2, dataStartRow: 3, frozenRows: 2, filter: true, colorFromTab: true }),
    config: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: false, colorFromTab: true }),
    log: Object.freeze({ headerRows: 1, dataStartRow: 2, frozenRows: 1, filter: true, colorFromTab: true })
  });

  const SYSTEM_HEADER_SCHEMAS = Object.freeze({
    config: Object.freeze(["Parámetro", "Valor", "Descripción"]),
    data: Object.freeze([
      ["", "", "", "TOTALES VISIBLES:", "=SUBTOTAL(109;E3:E)", "=SUBTOTAL(109;F3:F)", "=SUBTOTAL(109;G3:G)", "", "", "", "", "", "", ""],
      ["ID registro", "Referencia", "Fecha documento", "Concepto", "Base", "IVA", "Total", "Fecha pago", "Vencimiento", "Pagado", "Tercero", "Categoria", "Estado", "Proveedor"]
    ]),
    fixed_expenses: Object.freeze(["Activo", "Concepto", "Categoría", "Tercero", "Periodicidad", "Mes 1er Cargo", "Día de Cargo", "Importe Base", "% IVA", "% Ret. IRPF", "Importe Total", "Forma de Pago", "Descripción", "Notas Internas", "Tipo de Flujo"]),
    recurring_income: Object.freeze(["Activo", "Concepto", "Categoría", "Tercero", "Periodicidad", "Mes 1er Cargo", "Día de Cargo", "Importe Base", "% IVA", "% Ret. IRPF", "Importe Total", "Forma de Cobro", "Descripción", "Notas Internas", "Tipo de Flujo"]),
    banks: Object.freeze(["Nombre", "IBAN", "Saldo Inicial", "Uso", "Notas"]),
    team: Object.freeze(["Nombre", "Fecha Alta", "Bruto Mensual", "% SS Empresa", "Coste Mensual", "Provisión Despido", "Notas"]),
    balance_adjustments: Object.freeze(["Fecha", "Concepto", "Importe", "Categoría", "Notas", "Tipo de Flujo"]),
    inventory: Object.freeze(["Fecha Cierre", "Valor Contable", "Ajuste", "Método", "Notas"]),
    engine: Object.freeze(["ID Métrica", "Descripción", "Valor Calculado"]),
    dashboard: Object.freeze([]),
    log: Object.freeze(["Fecha", "Resultado", "Accion", "Registros", "Duracion ms", "Detalles"])
  });

  const SYSTEM_COLUMN_WIDTHS = Object.freeze({
    config: Object.freeze({ "Parámetro": 220, "Valor": 250, "Descripción": 400 }),
    fixed_expenses: Object.freeze({ Activo: 70, Concepto: 200, "Categoría": 160, Tercero: 180, Periodicidad: 100, "Mes 1er Cargo": 110, "Día de Cargo": 100, "Importe Base": 110, "% IVA": 80, "% Ret. IRPF": 100, "Importe Total": 120, "Forma de Pago": 150, "Descripción": 250, "Notas Internas": 250, "Tipo de Flujo": 130 }),
    recurring_income: Object.freeze({ Activo: 70, Concepto: 200, "Categoría": 160, Tercero: 180, Periodicidad: 100, "Mes 1er Cargo": 110, "Día de Cargo": 100, "Importe Base": 110, "% IVA": 80, "% Ret. IRPF": 100, "Importe Total": 120, "Forma de Cobro": 150, "Descripción": 250, "Notas Internas": 250, "Tipo de Flujo": 130 }),
    banks: Object.freeze({ Nombre: 200, IBAN: 220, "Saldo Inicial": 120, Uso: 200, Notas: 300 }),
    team: Object.freeze({ Nombre: 200, "Fecha Alta": 110, "Bruto Mensual": 120, "% SS Empresa": 100, "Coste Mensual": 120, "Provisión Despido": 140, Notas: 300 }),
    balance_adjustments: Object.freeze({ Fecha: 110, Concepto: 200, Importe: 120, "Categoría": 160, Notas: 300, "Tipo de Flujo": 130 }),
    inventory: Object.freeze({ "Fecha Cierre": 110, "Valor Contable": 120, Ajuste: 120, Método: 140, Notas: 300 }),
    engine: Object.freeze({ "ID Métrica": 200, "Descripción": 300, "Valor Calculado": 150 }),
    data: Object.freeze({ "ID registro": 110, Referencia: 120, "Fecha documento": 110, Concepto: 220, Base: 100, IVA: 100, Total: 100, "Fecha pago": 110, Vencimiento: 110, Pagado: 90, Tercero: 180, Categoria: 140, Estado: 110, Proveedor: 160 }),
    log: Object.freeze({ Fecha: 150, Resultado: 100, Accion: 220, Registros: 100, "Duracion ms": 110, Detalles: 400 })
  });

  const LOG_FIELD_MAPPINGS = Object.freeze({ Fecha: "timestamp", Resultado: "result", Accion: "action", Registros: "records", "Duracion ms": "durationMs", Detalles: "details" });

  const DATA_FIELD_MAPPINGS = Object.freeze({
    "ID registro": "id", Referencia: "reference", "Fecha documento": "date", Concepto: "concept", Base: "base", IVA: "tax", Total: "total",
    "Fecha pago": "paymentDate", Vencimiento: "dueDate", Pagado: "isPaid", Tercero: "thirdParty", Categoria: "category", Estado: "status", Proveedor: "providerId"
  });

  const SYSTEM_SHEET_PROFILES = Object.freeze({
    config: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.config, format: "config", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.config.length }),
    dashboard: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.dashboard, format: "canvas", gridlines: false, formats: [], rows: 100, columns: 26 }),
    data: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.data, format: "data", gridlines: false, formats: DATA_SHEET_FORMATS, rows: 10, columns: SYSTEM_HEADER_SCHEMAS.data[1].length }),
    fixed_expenses: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.fixed_expenses, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.fixed_expenses.length }),
    recurring_income: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.recurring_income, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.recurring_income.length }),
    banks: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.banks, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.banks.length }),
    team: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.team, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.team.length }),
    balance_adjustments: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.balance_adjustments, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.balance_adjustments.length }),
    inventory: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.inventory, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.inventory.length }),
    engine: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.engine, format: "config", gridlines: true, formats: [], rows: 100, columns: 3 }),
    // Matriz mensual (1 columna de etiqueta + 5 meses atrás + actual + 4 futuros = 11 columnas)
    cashflow_engine: Object.freeze({ headers: Object.freeze([]), format: "config", gridlines: true, formats: [], rows: 20, columns: 11 }),
    log: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.log, format: "log", gridlines: false, formats: [], rows: 10, columns: SYSTEM_HEADER_SCHEMAS.log.length }),
    fixed_expenses: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.fixed_expenses, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.fixed_expenses.length, frozenColumns: 2 }), // <-- AÑADIDO: frozenColumns: 2
    recurring_income: Object.freeze({ headers: SYSTEM_HEADER_SCHEMAS.recurring_income, format: "data", gridlines: true, formats: [], rows: 50, columns: SYSTEM_HEADER_SCHEMAS.recurring_income.length, frozenColumns: 2 }), // <-- AÑADIDO: frozenColumns: 2
  });

  // Obtenemos el catálogo base del módulo SystemCatalog
  const catalogBase = SystemCatalog.getAll();

  const SYSTEM_SHEETS = Object.freeze(catalogBase.map(definition =>
    Object.freeze(Object.assign({}, definition, SYSTEM_SHEET_PROFILES[definition.profile], {
      tabColor: tabColorsTokens[definition.tabColorKey]
    }))
  ));

  function getSystemSheetDefinitions() {
    return SYSTEM_SHEETS.slice().sort((left, right) => left.order - right.order);
  }

  function getSystemDataHeaders() {
    const schema = SYSTEM_HEADER_SCHEMAS.data;
    return Array.isArray(schema[0]) ? schema[schema.length - 1] : schema;
  }

  function validateSystemCatalog() {
    const keys = catalogBase.map(definition => definition.key);
    const names = SYSTEM_SHEETS.map(definition => definition.name);
    const orders = SYSTEM_SHEETS.map(definition => definition.order);
    if (new Set(keys).size !== keys.length) throw new Error("Hay claves de hojas del sistema duplicadas.");
    if (new Set(names).size !== names.length) throw new Error("Hay nombres de hojas del sistema duplicados.");
    if (new Set(orders).size !== orders.length) throw new Error("Hay posiciones de hojas del sistema duplicadas.");
    if (catalogBase.some(definition => !SYSTEM_SHEET_PROFILES[definition.profile] || !definition.tabColorKey)) throw new Error("Cada hoja debe declarar un perfil y color de pestaña.");
    if (SYSTEM_SHEETS.some(definition => !definition.headers || !Array.isArray(definition.headers))) throw new Error("Cada hoja del sistema debe declarar cabeceras válidas.");
    return true;
  }

  function getSystemSheetByKey(key) {
    const definition = SYSTEM_SHEETS.find(item => item.key === key);
    if (!definition) throw new Error(`Hoja del sistema no declarada: ${key}.`);
    return definition;
  }

  // Exponemos el contrato público del catálogo de definiciones
  return Object.freeze({
    formats: DATA_SHEET_FORMATS,
    headerTemplates: SYSTEM_HEADER_TEMPLATES,
    headerSchemas: SYSTEM_HEADER_SCHEMAS,
    columnWidths: SYSTEM_COLUMN_WIDTHS,
    mappings: Object.freeze({
      log: LOG_FIELD_MAPPINGS,
      data: DATA_FIELD_MAPPINGS
    }),
    profiles: SYSTEM_SHEET_PROFILES,
    sheets: SYSTEM_SHEETS,

    getSystemSheetDefinitions,
    getSystemDataHeaders,
    validate: validateSystemCatalog,
    getSystemSheetByKey
  });
})();