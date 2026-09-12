/**
 * 01_SheetCatalog.js
 * Nivel: Configuración y Metadatos (Infraestructura / Dominio)
 * Responsabilidad: Única fuente de verdad para la estructura y políticas de las hojas del sistema.
 */

// Usamos el patrón Namespace para ocultar las variables de configuración del ámbito global.
const SystemCatalog = (function () {
  // 1. Emulación de Enums (Java-like) para evitar "Magic Strings" y errores tipográficos
  const SHEET_PROFILES = Object.freeze({
    CONFIG: "config",
    DASHBOARD: "dashboard",
    DATA: "data",
    LOG: "log",
    ENGINE: "engine"
  });

  const HEADER_TEMPLATES = Object.freeze({
    NONE: "none",
    CONFIG: "config",
    TABLE: "table",
    DATABASE: "database",
    LOG: "log"
  });

  const BODY_TEMPLATES = Object.freeze({
    CONFIGURATION: "configuration",
    DERIVED: "derived",
    IMPORTED: "imported",
    APPEND_ONLY: "appendOnly",
    SEEDED_TABLE: "seededTable",
    ENGINE: "engine",
    CANVAS: "canvas"
  });

  // 2. El Catálogo: Equivalente a un Enum complejo en Java.
  const SHEET_CATALOG = Object.freeze([
    Object.freeze({ key: "config", name: "Ajustes", order: 1, profile: SHEET_PROFILES.CONFIG, tabColorKey: "config", headerTemplate: HEADER_TEMPLATES.CONFIG, bodyTemplate: BODY_TEMPLATES.CONFIGURATION, visible: true, protected: false }),
    Object.freeze({ key: "dashboard", name: "Dashboard", order: 2, profile: SHEET_PROFILES.DASHBOARD, tabColorKey: "dashboard", headerTemplate: HEADER_TEMPLATES.NONE, bodyTemplate: BODY_TEMPLATES.CANVAS, visible: true, protected: false }),
    Object.freeze({ key: "sales", name: "Ventas", order: 3, profile: SHEET_PROFILES.DATA, tabColorKey: "sales", headerTemplate: HEADER_TEMPLATES.DATABASE, bodyTemplate: BODY_TEMPLATES.IMPORTED, visible: false, protected: true }),
    Object.freeze({ key: "purchases", name: "Compras", order: 4, profile: SHEET_PROFILES.DATA, tabColorKey: "purchases", headerTemplate: HEADER_TEMPLATES.DATABASE, bodyTemplate: BODY_TEMPLATES.IMPORTED, visible: false, protected: true }),
    Object.freeze({ key: "refunds", name: "Abonos", order: 5, profile: SHEET_PROFILES.DATA, tabColorKey: "refunds", headerTemplate: HEADER_TEMPLATES.DATABASE, bodyTemplate: BODY_TEMPLATES.IMPORTED, visible: false, protected: true }),
    Object.freeze({ key: "expenses", name: "Gastos", order: 6, profile: SHEET_PROFILES.DATA, tabColorKey: "expenses", headerTemplate: HEADER_TEMPLATES.DATABASE, bodyTemplate: BODY_TEMPLATES.IMPORTED, visible: false, protected: true }),
    Object.freeze({ key: "log", name: "Logs", order: 7, profile: SHEET_PROFILES.LOG, tabColorKey: "log", headerTemplate: HEADER_TEMPLATES.LOG, bodyTemplate: BODY_TEMPLATES.APPEND_ONLY, visible: false, protected: false }),
    Object.freeze({ key: "fixed_expenses", name: "Gastos Fijos", order: 8, profile: "fixed_expenses", tabColorKey: "expenses", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE, visible: true, protected: false }),
    Object.freeze({ key: "recurring_income", name: "Ingresos Recurrentes", order: 9, profile: "recurring_income", tabColorKey: "sales", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE, visible: true, protected: false }),
    Object.freeze({ key: "banks", name: "Bancos", order: 10, profile: "banks", tabColorKey: "dashboard", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE, visible: true, protected: false }),
    Object.freeze({ key: "team", name: "Equipo", order: 11, profile: "team", tabColorKey: "expenses", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE, visible: true, protected: false }),
    Object.freeze({ key: "balance_adjustments", name: "Ajustes de Saldo", order: 12, profile: "balance_adjustments", tabColorKey: "dashboard", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE, visible: true, protected: false }),
    Object.freeze({ key: "inventory", name: "Inventario", order: 13, profile: "inventory", tabColorKey: "dashboard", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.SEEDED_TABLE, visible: true, protected: false }),
    Object.freeze({ key: "engine", name: "Cálculos", order: 14, profile: SHEET_PROFILES.ENGINE, tabColorKey: "log", headerTemplate: HEADER_TEMPLATES.TABLE, bodyTemplate: BODY_TEMPLATES.ENGINE, visible: false, protected: false }),
    Object.freeze({ key: "cashflow_engine", name: "Matriz_Cashflow", order: 15, profile: "cashflow_engine", tabColorKey: "log", headerTemplate: HEADER_TEMPLATES.NONE, bodyTemplate: BODY_TEMPLATES.DERIVED, visible: false, protected: false })
    // TODO: [POST-MVP] Extensibilidad de Usuario
    // Añadir aquí: Object.freeze({ key: "custom_kpis", name: "Mis KPIs", ... })
    // Esquema previsto: ["Activo", "Nombre del KPI", "Fórmula (Cálculo nativo)", "Formato", "Notas"]
    // IMPORTANTE: Separar siempre esta hoja del usuario de la hoja "engine" del sistema para evitar sobreescrituras en las reparaciones.
  ]);

  // 3. API de Consulta (Repositorio/Registry)
  // Centralizamos cómo el sistema lee el catálogo y exponemos SÓLO estos métodos.
  return Object.freeze({
    /** Devuelve el catálogo completo (Inmutable) */
    getAll: () => SHEET_CATALOG,

    /** Busca la definición de una hoja por su clave interna (ej. "sales") */
    getByKey: (key) => {
      const sheet = SHEET_CATALOG.find(s => s.key === key);
      if (!sheet) throw new Error(`Catálogo: No se encontró la hoja con clave '${key}'`);
      return sheet;
    },

    /** Devuelve un array solo con los nombres visuales (ej. ["Ajustes", "Dashboard", ...]) */
    getManagedNames: () => SHEET_CATALOG.map(s => s.name),

    /** Devuelve un diccionario rápido de Key -> Nombre { "sales": "Ventas", ... } */
    getNamesMap: () => SHEET_CATALOG.reduce((map, def) => {
      map[def.key] = def.name;
      return map;
    }, {})
  });
})();