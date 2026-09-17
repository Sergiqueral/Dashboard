/**
 * 08_SystemDefinitions.js
 * Nivel: Configuración y Metadatos (Dominio Agnóstico)
 * Responsabilidad: Catálogos declarativos de datos y perfiles del sistema.
 * Patrón: Namespace (IIFE) para aislar la configuración del ámbito global.
 */

const SystemDefinitions = (function () {
  // Resolutor de dependencias para los estilos (Conecta con 02_Styles.js)
  const formatTokens = Styles.format;
  const tabColorsTokens = Styles.tabColors;

  const DATA_SHEET_FORMATS = Object.freeze([
    Object.freeze({
      headers: ["Fecha documento", "Fecha pago", "Vencimiento"],
      type: "DATE",
      pattern: formatTokens.date,
    }),
    Object.freeze({
      headers: ["Base", "IVA", "Total"],
      type: "NUMBER",
      pattern: formatTokens.number,
    }),
  ]);

  const SYSTEM_HEADER_TEMPLATES = Object.freeze({
    none: Object.freeze({
      headerRows: 0,
      dataStartRow: 1,
      frozenRows: 0,
      filter: false,
      colorFromTab: false,
    }),
    table: Object.freeze({
      headerRows: 1,
      dataStartRow: 2,
      frozenRows: 1,
      filter: true,
      colorFromTab: true,
    }),
    database: Object.freeze({
      headerRows: 1,
      dataStartRow: 2,
      frozenRows: 1,
      filter: true,
      colorFromTab: true,
    }),
    config: Object.freeze({
      headerRows: 1,
      dataStartRow: 2,
      frozenRows: 1,
      filter: false,
      colorFromTab: true,
    }),
    log: Object.freeze({
      headerRows: 1,
      dataStartRow: 2,
      frozenRows: 1,
      filter: true,
      colorFromTab: true,
    }),
  });

  const SYSTEM_VALUE_CATALOGS = Object.freeze({
    periodicities: Object.freeze([
      "Mensual",
      "Bimestral",
      "Trimestral",
      "Anual",
      "Bienal",
    ]),
    paymentMethods: Object.freeze([
      "Domiciliación bancaria",
      "Transferencia",
      "Tarjeta de crédito",
      "Tarjeta de débito",
      "Efectivo",
      "Cheque",
      "PayPal",
      "Stripe",
      "Bizum",
      "Otro",
    ]),
  });

  const SYSTEM_HEADER_SCHEMAS = Object.freeze({
    config: Object.freeze(["Parámetro", "Valor", "Descripción"]),
    data: Object.freeze([
      "ID registro",
      "Referencia",
      "Fecha documento",
      "Concepto",
      "Base",
      "IVA",
      "Total",
      "Fecha pago",
      "Vencimiento",
      "Pagado",
      "Tercero",
      "Categoria",
      "Estado",
      "Proveedor",
    ]),
    fixed_expenses: Object.freeze([
      "Activo",
      "Concepto",
      "Categoría",
      "Tipo de Flujo",
      "Tercero",
      "Periodicidad",
      "Mes 1er Cargo",
      "Día de Cargo",
      "Importe Base",
      "% IVA",
      "% Ret. IRPF",
      "Importe Total",
      "Forma de Pago",
      "Cuenta Bancaria",
      "Notas Internas",
    ]),
    recurring_income: Object.freeze([
      "Activo",
      "Concepto",
      "Categoría",
      "Tipo de Flujo",
      "Tercero",
      "Periodicidad",
      "Mes 1er Cargo",
      "Día de Cargo",
      "Importe Base",
      "% IVA",
      "% Ret. IRPF",
      "Importe Total",
      "Forma de Cobro",
      "Cuenta Bancaria",
      "Notas Internas",
    ]),
    banks: Object.freeze([
      "Activo",
      "Nombre",
      "Tipo",
      "IBAN / Identificador",
      "Saldo Inicial",
      "Saldo Actual",
      "Uso",
      "Notas",
    ]),
    team: Object.freeze([
      "Activo",
      "Nombre",
      "Departamento",
      "Tipo de Contrato",
      "Tipo de Jornada",
      "Horas Semanales",
      "Fecha Alta",
      "Fecha Baja",
      "Bruto Mensual",
      "% SS Empresa",
      "Neto Mensual",
      "Coste Mensual",
      "Coste por Hora",
      "Días de Vacaciones",
      "Provisión Despido",
      "Notas",
      "Pagas Extra/Año",
      "Importe Paga Extra",
      "Pagas Prorrateadas",
      "Mes Paga Extra 1",
      "Mes Paga Extra 2",
      "Horas Extra/Mes",
      "Precio Hora Extra",
      "Otros Costes/Mes",
      "Provisión Mensual Pagas Extra",
      "Coste Horas Extra/Mes",
    ]),
    balance_adjustments: Object.freeze([
      "Fecha",
      "Concepto",
      "Categoría",
      "Tipo de Flujo",
      "Cuenta Origen",
      "Cuenta Destino",
      "Importe",
      "Notas",
    ]),
    inventory: Object.freeze([
      "Fecha Cierre",
      "Valor Contable",
      "Ajuste",
      "Valor Final",
      "Método",
      "Notas",
    ]),
    engine: Object.freeze([
      "ID Métrica",
      "Descripción",
      "Valor Calculado",
      "Notas",
    ]),
    dashboard: Object.freeze([]),
    log: Object.freeze([
      "Fecha",
      "Resultado",
      "Accion",
      "Registros",
      "Duracion ms",
      "Detalles",
    ]),
    app_kpis: Object.freeze([
      "ID Métrica",
      "Título",
      "Valor Formateado",
      "Valor Numérico",
      "Categoría",
      "Tendencia",
      "Icono",
      "Color",
    ]),
    app_cashflow: Object.freeze([
      "Mes Key",
      "Mes Etiqueta",
      "Cobros Previstos",
      "Pagos Previstos",
      "Flujo Neto",
      "Saldo Proyectado",
    ]),
    app_control: Object.freeze([
      "ID",
      "Última Sincronización",
      "Estado",
      "Registros",
      "Solicitar Sync",
    ]),
  });

  const SYSTEM_COLUMN_WIDTHS = Object.freeze({
    config: Object.freeze({ Parámetro: 240, Valor: 250, Descripción: 450 }),
    fixed_expenses: Object.freeze({
      Activo: 70,
      Concepto: 220,
      Categoría: 150,
      "Tipo de Flujo": 120,
      Tercero: 170,
      Periodicidad: 100,
      "Mes 1er Cargo": 110,
      "Día de Cargo": 90,
      "Importe Base": 110,
      "% IVA": 70,
      "% Ret. IRPF": 95,
      "Importe Total": 120,
      "Forma de Pago": 150,
      "Cuenta Bancaria": 190,
      "Notas Internas": 300,
    }),
    recurring_income: Object.freeze({
      Activo: 70,
      Concepto: 220,
      Categoría: 150,
      "Tipo de Flujo": 120,
      Tercero: 170,
      Periodicidad: 100,
      "Mes 1er Cargo": 110,
      "Día de Cargo": 90,
      "Importe Base": 110,
      "% IVA": 70,
      "% Ret. IRPF": 95,
      "Importe Total": 120,
      "Forma de Cobro": 150,
      "Cuenta Bancaria": 190,
      "Notas Internas": 300,
    }),
    banks: Object.freeze({
      Activo: 70,
      Nombre: 200,
      Tipo: 170,
      "IBAN / Identificador": 220,
      "Saldo Inicial": 120,
      "Saldo Actual": 120,
      Uso: 210,
      Notas: 300,
    }),
    team: Object.freeze({
      Activo: 70,
      Nombre: 190,
      Departamento: 150,
      "Tipo de Contrato": 140,
      "Tipo de Jornada": 120,
      "Horas Semanales": 110,
      "Fecha Alta": 100,
      "Fecha Baja": 100,
      "Bruto Mensual": 110,
      "% SS Empresa": 100,
      "Neto Mensual": 110,
      "Coste Mensual": 120,
      "Coste por Hora": 110,
      "Días de Vacaciones": 120,
      "Provisión Despido": 130,
      Notas: 260,
      "Pagas Extra/Año": 105,
      "Importe Paga Extra": 120,
      "Pagas Prorrateadas": 125,
      "Mes Paga Extra 1": 120,
      "Mes Paga Extra 2": 120,
      "Horas Extra/Mes": 110,
      "Precio Hora Extra": 115,
      "Otros Costes/Mes": 120,
      "Provisión Mensual Pagas Extra": 150,
      "Coste Horas Extra/Mes": 140,
    }),
    balance_adjustments: Object.freeze({
      Fecha: 100,
      Concepto: 220,
      Categoría: 170,
      "Tipo de Flujo": 120,
      "Cuenta Origen": 180,
      "Cuenta Destino": 180,
      Importe: 120,
      Notas: 280,
    }),
    inventory: Object.freeze({
      "Fecha Cierre": 110,
      "Valor Contable": 120,
      Ajuste: 120,
      "Valor Final": 120,
      Método: 140,
      Notas: 300,
    }),
    engine: Object.freeze({
      "ID Métrica": 200,
      Descripción: 300,
      "Valor Calculado": 150,
      Notas: 500,
    }),
    data: Object.freeze({
      "ID registro": 110,
      Referencia: 120,
      "Fecha documento": 110,
      Concepto: 220,
      Base: 100,
      IVA: 100,
      Total: 100,
      "Fecha pago": 110,
      Vencimiento: 110,
      Pagado: 90,
      Tercero: 180,
      Categoria: 140,
      Estado: 110,
      Proveedor: 160,
    }),
    log: Object.freeze({
      Fecha: 150,
      Resultado: 100,
      Accion: 220,
      Registros: 100,
      "Duracion ms": 110,
      Detalles: 400,
    }),
    app_kpis: Object.freeze({
      "ID Métrica": 160,
      Título: 180,
      "Valor Formateado": 130,
      "Valor Numérico": 120,
      Categoría: 140,
      Tendencia: 100,
      Icono: 100,
      Color: 100,
    }),
    app_cashflow: Object.freeze({
      "Mes Key": 100,
      "Mes Etiqueta": 120,
      "Cobros Previstos": 130,
      "Pagos Previstos": 130,
      "Flujo Neto": 130,
      "Saldo Proyectado": 140,
    }),
    app_control: Object.freeze({
      ID: 150,
      "Última Sincronización": 180,
      Estado: 120,
      Registros: 100,
      "Solicitar Sync": 120,
    }),
  });

  const LOG_FIELD_MAPPINGS = Object.freeze({
    Fecha: "timestamp",
    Resultado: "result",
    Accion: "action",
    Registros: "records",
    "Duracion ms": "durationMs",
    Detalles: "details",
  });

  const DATA_FIELD_MAPPINGS = Object.freeze({
    "ID registro": "id",
    Referencia: "reference",
    "Fecha documento": "date",
    Concepto: "concept",
    Base: "base",
    IVA: "tax",
    Total: "total",
    "Fecha pago": "paymentDate",
    Vencimiento: "dueDate",
    Pagado: "isPaid",
    Tercero: "thirdParty",
    Categoria: "category",
    Estado: "status",
    Proveedor: "providerId",
  });

  const SYSTEM_SHEET_PROFILES = Object.freeze({
    config: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.config,
      format: "config",
      gridlines: true,
      formats: [],
      rows: 150,
      columns: SYSTEM_HEADER_SCHEMAS.config.length,
    }),
    dashboard: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.dashboard,
      format: "canvas",
      gridlines: false,
      formats: [],
      rows: 150,
      columns: 26,
    }),
    data: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.data,
      format: "data",
      gridlines: false,
      formats: DATA_SHEET_FORMATS,
      rows: 10,
      columns: SYSTEM_HEADER_SCHEMAS.data.length,
    }),
    fixed_expenses: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.fixed_expenses,
      format: "data",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.fixed_expenses.length,
      frozenColumns: 2,
    }),
    recurring_income: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.recurring_income,
      format: "data",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.recurring_income.length,
      frozenColumns: 2,
    }),
    banks: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.banks,
      format: "data",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.banks.length,
    }),
    team: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.team,
      format: "data",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.team.length,
    }),
    balance_adjustments: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.balance_adjustments,
      format: "data",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.balance_adjustments.length,
    }),
    inventory: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.inventory,
      format: "data",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.inventory.length,
    }),
    engine: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.engine,
      format: "config",
      gridlines: true,
      formats: [],
      rows: 200,
      columns: 4,
    }),
    // Tamaño inicial; Matriz_Cashflow amplía filas y columnas según histórico y previsión.
    cashflow_engine: Object.freeze({
      headers: Object.freeze([]),
      format: "config",
      gridlines: true,
      formats: [],
      rows: 80,
      columns: 44,
    }),
    log: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.log,
      format: "log",
      gridlines: false,
      formats: [],
      rows: 10,
      columns: SYSTEM_HEADER_SCHEMAS.log.length,
    }),
    app_kpis: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.app_kpis,
      format: "table",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.app_kpis.length,
    }),
    app_cashflow: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.app_cashflow,
      format: "table",
      gridlines: true,
      formats: [],
      rows: 50,
      columns: SYSTEM_HEADER_SCHEMAS.app_cashflow.length,
    }),
    app_control: Object.freeze({
      headers: SYSTEM_HEADER_SCHEMAS.app_control,
      format: "table",
      gridlines: true,
      formats: [],
      rows: 10,
      columns: SYSTEM_HEADER_SCHEMAS.app_control.length,
    }),
  });

  // Obtenemos el catálogo base del módulo SystemCatalog
  const catalogBase = SystemCatalog.getAll();

  const SYSTEM_SHEETS = Object.freeze(
    catalogBase.map((definition) =>
      Object.freeze(
        Object.assign(
          {},
          definition,
          SYSTEM_SHEET_PROFILES[definition.profile],
          {
            tabColor: tabColorsTokens[definition.tabColorKey],
          },
        ),
      ),
    ),
  );

  function getSystemSheetDefinitions() {
    return SYSTEM_SHEETS.slice().sort(
      (left, right) => left.order - right.order,
    );
  }

  function getSystemDataHeaders() {
    const schema = SYSTEM_HEADER_SCHEMAS.data;
    return Array.isArray(schema[0]) ? schema[schema.length - 1] : schema;
  }

  function validateSystemCatalog() {
    const keys = catalogBase.map((definition) => definition.key);
    const names = SYSTEM_SHEETS.map((definition) => definition.name);
    const orders = SYSTEM_SHEETS.map((definition) => definition.order);
    if (new Set(keys).size !== keys.length)
      throw new Error("Hay claves de hojas del sistema duplicadas.");
    if (new Set(names).size !== names.length)
      throw new Error("Hay nombres de hojas del sistema duplicados.");
    if (new Set(orders).size !== orders.length)
      throw new Error("Hay posiciones de hojas del sistema duplicadas.");
    if (
      catalogBase.some(
        (definition) =>
          !SYSTEM_SHEET_PROFILES[definition.profile] || !definition.tabColorKey,
      )
    )
      throw new Error("Cada hoja debe declarar un perfil y color de pestaña.");
    if (
      SYSTEM_SHEETS.some(
        (definition) =>
          !definition.headers || !Array.isArray(definition.headers),
      )
    )
      throw new Error("Cada hoja del sistema debe declarar cabeceras válidas.");

    // Verificación de integridad entre esquemas de cabeceras y anchos de columna declarados
    for (const [profile, widthsMap] of Object.entries(SYSTEM_COLUMN_WIDTHS)) {
      const schemaHeaders = SYSTEM_HEADER_SCHEMAS[profile];
      if (schemaHeaders && Array.isArray(schemaHeaders)) {
        for (const headerKey of Object.keys(widthsMap)) {
          if (!schemaHeaders.includes(headerKey)) {
            throw new Error(
              `Cabecera huérfana en SYSTEM_COLUMN_WIDTHS[${profile}]: "${headerKey}" no existe en SYSTEM_HEADER_SCHEMAS[${profile}].`,
            );
          }
        }
      }
    }
    return true;
  }

  function getSystemSheetByKey(key) {
    const definition = SYSTEM_SHEETS.find((item) => item.key === key);
    if (!definition) throw new Error(`Hoja del sistema no declarada: ${key}.`);
    return definition;
  }

  // Exponemos el contrato público del catálogo de definiciones
  return Object.freeze({
    formats: DATA_SHEET_FORMATS,
    headerTemplates: SYSTEM_HEADER_TEMPLATES,
    headerSchemas: SYSTEM_HEADER_SCHEMAS,
    valueCatalogs: SYSTEM_VALUE_CATALOGS,
    columnWidths: SYSTEM_COLUMN_WIDTHS,
    mappings: Object.freeze({
      log: LOG_FIELD_MAPPINGS,
      data: DATA_FIELD_MAPPINGS,
    }),
    profiles: SYSTEM_SHEET_PROFILES,
    sheets: SYSTEM_SHEETS,

    getSystemSheetDefinitions,
    getSystemDataHeaders,
    validate: validateSystemCatalog,
    getSystemSheetByKey,
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.SystemDefinitions = SystemDefinitions;
}
