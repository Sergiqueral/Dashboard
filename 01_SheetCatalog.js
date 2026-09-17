/**
 * @file 01_SheetCatalog.js
 * @description Nivel: Configuración y Metadatos (Infraestructura / Dominio).
 * Responsabilidad: Única fuente de verdad para la estructura y políticas de las hojas del sistema.
 */

/**
 * @typedef {Object} SheetDefinition
 * @property {string} key - Identificador interno inmutable de la hoja (ej. "sales").
 * @property {string} name - Nombre visual que verá el usuario en la pestaña.
 * @property {number} order - Posición física de la pestaña de izquierda a derecha.
 * @property {string} profile - Perfil de la hoja que determina sus columnas y formato.
 * @property {string} tabColorKey - Clave de color definida en el sistema de diseño (Styles).
 * @property {string} headerTemplate - Plantilla estructural para la cabecera (ej. "database").
 * @property {string} bodyTemplate - Plantilla de inicialización de datos (ej. "imported").
 * @property {boolean} visible - Si es true, la pestaña se muestra; si es false, se oculta.
 * @property {boolean} protected - Si es true, la hoja recibe bloqueos contra edición accidental.
 */

/**
 * @namespace SystemCatalog
 * @description Patrón Namespace para ocultar las variables de configuración del ámbito global.
 */
const SystemCatalog = (function () {
  // 1. Emulación de Enums (Java-like) para evitar "Magic Strings" y errores tipográficos

  /** @enum {string} Perfiles estructurales de hoja */
  const SHEET_PROFILES = Object.freeze({
    CONFIG: "config",
    DASHBOARD: "dashboard",
    DATA: "data",
    LOG: "log",
    ENGINE: "engine",
    FIXED_EXPENSES: "fixed_expenses",
    RECURRING_INCOME: "recurring_income",
    BANKS: "banks",
    TEAM: "team",
    BALANCE_ADJUSTMENTS: "balance_adjustments",
    INVENTORY: "inventory",
    CASHFLOW_ENGINE: "cashflow_engine",
    APP_KPIS: "app_kpis",
    APP_CASHFLOW: "app_cashflow",
    APP_CONTROL: "app_control",
  });

  /** @enum {string} Plantillas arquitectónicas de cabecera */
  const HEADER_TEMPLATES = Object.freeze({
    NONE: "none",
    CONFIG: "config",
    TABLE: "table",
    DATABASE: "database",
    LOG: "log",
  });

  /** @enum {string} Plantillas de inicialización y comportamiento del cuerpo */
  const BODY_TEMPLATES = Object.freeze({
    CONFIGURATION: "configuration",
    DERIVED: "derived",
    IMPORTED: "imported",
    APPEND_ONLY: "appendOnly",
    SEEDED_TABLE: "seededTable",
    ENGINE: "engine",
    CANVAS: "canvas",
  });

  /** @enum {string} Claves internas inmutables de las hojas */
  const SHEET_KEYS = Object.freeze({
    CONFIG: "config",
    DASHBOARD: "dashboard",
    SALES: "sales",
    PURCHASES: "purchases",
    REFUNDS: "refunds",
    EXPENSES: "expenses",
    LOG: "log",
    FIXED_EXPENSES: "fixed_expenses",
    RECURRING_INCOME: "recurring_income",
    BANKS: "banks",
    TEAM: "team",
    BALANCE_ADJUSTMENTS: "balance_adjustments",
    INVENTORY: "inventory",
    ENGINE: "engine",
    CASHFLOW_ENGINE: "cashflow_engine",
    APP_KPIS: "app_kpis",
    APP_CASHFLOW: "app_cashflow",
    APP_CONTROL: "app_control",
  });

  /**
   * @private
   * @type {Array<SheetDefinition>}
   * @description El Catálogo: Equivalente a un Enum complejo.
   */
  const SHEET_CATALOG = Object.freeze([
    Object.freeze({
      key: "config",
      name: "Ajustes",
      order: 1,
      profile: SHEET_PROFILES.CONFIG,
      tabColorKey: "config",
      headerTemplate: HEADER_TEMPLATES.CONFIG,
      bodyTemplate: BODY_TEMPLATES.CONFIGURATION,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "dashboard",
      name: "Dashboard",
      order: 2,
      profile: SHEET_PROFILES.DASHBOARD,
      tabColorKey: "dashboard",
      headerTemplate: HEADER_TEMPLATES.NONE,
      bodyTemplate: BODY_TEMPLATES.CANVAS,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "sales",
      name: "Ventas",
      order: 3,
      profile: SHEET_PROFILES.DATA,
      tabColorKey: "sales",
      headerTemplate: HEADER_TEMPLATES.DATABASE,
      bodyTemplate: BODY_TEMPLATES.IMPORTED,
      visible: false,
      protected: true,
    }),
    Object.freeze({
      key: "purchases",
      name: "Compras",
      order: 4,
      profile: SHEET_PROFILES.DATA,
      tabColorKey: "purchases",
      headerTemplate: HEADER_TEMPLATES.DATABASE,
      bodyTemplate: BODY_TEMPLATES.IMPORTED,
      visible: false,
      protected: true,
    }),
    Object.freeze({
      key: "refunds",
      name: "Abonos",
      order: 5,
      profile: SHEET_PROFILES.DATA,
      tabColorKey: "refunds",
      headerTemplate: HEADER_TEMPLATES.DATABASE,
      bodyTemplate: BODY_TEMPLATES.IMPORTED,
      visible: false,
      protected: true,
    }),
    Object.freeze({
      key: "expenses",
      name: "Gastos",
      order: 6,
      profile: SHEET_PROFILES.DATA,
      tabColorKey: "expenses",
      headerTemplate: HEADER_TEMPLATES.DATABASE,
      bodyTemplate: BODY_TEMPLATES.IMPORTED,
      visible: false,
      protected: true,
    }),
    Object.freeze({
      key: "log",
      name: "Logs",
      order: 7,
      profile: SHEET_PROFILES.LOG,
      tabColorKey: "log",
      headerTemplate: HEADER_TEMPLATES.LOG,
      bodyTemplate: BODY_TEMPLATES.APPEND_ONLY,
      visible: false,
      protected: false,
    }),
    Object.freeze({
      key: "fixed_expenses",
      name: "Gastos Fijos",
      order: 8,
      profile: SHEET_PROFILES.FIXED_EXPENSES,
      tabColorKey: "expenses",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "recurring_income",
      name: "Ingresos Recurrentes",
      order: 9,
      profile: SHEET_PROFILES.RECURRING_INCOME,
      tabColorKey: "sales",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "banks",
      name: "Bancos",
      order: 10,
      profile: SHEET_PROFILES.BANKS,
      tabColorKey: "dashboard",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "team",
      name: "Equipo",
      order: 11,
      profile: SHEET_PROFILES.TEAM,
      tabColorKey: "expenses",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "balance_adjustments",
      name: "Ajustes de Saldo",
      order: 12,
      profile: SHEET_PROFILES.BALANCE_ADJUSTMENTS,
      tabColorKey: "dashboard",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "inventory",
      name: "Inventario",
      order: 13,
      profile: SHEET_PROFILES.INVENTORY,
      tabColorKey: "dashboard",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE,
      visible: true,
      protected: false,
    }),
    Object.freeze({
      key: "engine",
      name: "Cálculos",
      order: 14,
      profile: SHEET_PROFILES.ENGINE,
      tabColorKey: "log",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.ENGINE,
      visible: false,
      protected: false,
    }),
    Object.freeze({
      key: "cashflow_engine",
      name: "Matriz_Cashflow",
      order: 15,
      profile: SHEET_PROFILES.CASHFLOW_ENGINE,
      tabColorKey: "log",
      headerTemplate: HEADER_TEMPLATES.NONE,
      bodyTemplate: BODY_TEMPLATES.DERIVED,
      visible: false,
      protected: false,
    }),
    Object.freeze({
      key: "app_kpis",
      name: "App_KPIs",
      order: 16,
      profile: SHEET_PROFILES.APP_KPIS,
      tabColorKey: "dashboard",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.DERIVED,
      visible: false,
      protected: false,
    }),
    Object.freeze({
      key: "app_cashflow",
      name: "App_Cashflow",
      order: 17,
      profile: SHEET_PROFILES.APP_CASHFLOW,
      tabColorKey: "dashboard",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.DERIVED,
      visible: false,
      protected: false,
    }),
    Object.freeze({
      key: "app_control",
      name: "App_Control",
      order: 18,
      profile: SHEET_PROFILES.APP_CONTROL,
      tabColorKey: "config",
      headerTemplate: HEADER_TEMPLATES.TABLE,
      bodyTemplate: BODY_TEMPLATES.DERIVED,
      visible: false,
      protected: false,
    }),
  ]);

  // 3. API de Consulta (Repositorio/Registry)
  return Object.freeze({
    /** @property {Object} PROFILES - Enums de perfiles estructurales de hoja */
    PROFILES: SHEET_PROFILES,

    /** @property {Object} HEADER_TEMPLATES - Enums de plantillas de cabecera */
    HEADER_TEMPLATES: HEADER_TEMPLATES,

    /** @property {Object} BODY_TEMPLATES - Enums de plantillas de cuerpo */
    BODY_TEMPLATES: BODY_TEMPLATES,

    /**
     * @function getAll
     * @description Devuelve el catálogo completo (Inmutable).
     * @returns {Array<SheetDefinition>} Matriz con todas las definiciones de hojas.
     */
    getAll: () => SHEET_CATALOG,

    /**
     * @function getByKey
     * @description Busca la definición de una hoja por su clave interna.
     * @param {string} key - Identificador interno (ej. "sales").
     * @returns {SheetDefinition} La definición exacta de la hoja.
     * @throws {Error} Si la clave no existe en el catálogo.
     */
    getByKey: (key) => {
      const sheet = SHEET_CATALOG.find((s) => s.key === key);
      if (!sheet)
        throw new Error(`Catálogo: No se encontró la hoja con clave '${key}'`);
      return sheet;
    },

    /**
     * @function getManagedNames
     * @description Devuelve un array solo con los nombres visuales.
     * @returns {Array<string>} Lista de nombres (ej. ["Ajustes", "Dashboard", ...]).
     */
    getManagedNames: () => SHEET_CATALOG.map((s) => s.name),

    /**
     * @function getNamesMap
     * @description Devuelve un diccionario rápido para mapeos.
     * @returns {Object<string, string>} Diccionario Key -> Nombre (ej. { "sales": "Ventas" }).
     */
    getNamesMap: () =>
      SHEET_CATALOG.reduce((map, def) => {
        map[def.key] = def.name;
        return map;
      }, {}),

    /** @property {Object} SHEET_KEYS - Enums de claves internas de hoja */
    SHEET_KEYS: SHEET_KEYS,

    /**
     * @function getSheetName
     * @description Devuelve el nombre visual configurado para una clave de hoja.
     * @param {string} key - Clave interna de la hoja (ej. "sales", "banks").
     * @param {string} [fallback] - Nombre fallback si la clave no existiera en el catálogo.
     * @returns {string} Nombre visual de la pestaña.
     */
    getSheetName: (key, fallback = "") => {
      const sheet = SHEET_CATALOG.find((s) => s.key === key);
      return sheet ? sheet.name : fallback || key;
    },
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.SystemCatalog = SystemCatalog;
}
