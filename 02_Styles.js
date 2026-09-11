/**
 * 02_Styles.js
 * Nivel: Configuración (UI / Presentación)
 * Responsabilidad: Única fuente de verdad para los "Design Tokens" (colores, formatos, layouts).
 * No contiene lógica de negocio ni interactúa directamente con APIs, salvo utilidades gráficas ligeras.
 * Patrón: Namespace (IIFE) para aislamiento del ámbito global.
 */

const Styles = (function() {
  const TOKENS = Object.freeze({
    canvas: Object.freeze({ background: "#f1f3f4", gridWidth: 40, marginWidth: 20 }),

    /** Formatos base de datos */
    format: Object.freeze({
      number: "#,##0.00",
      date: "dd/mm/yyyy",
    }),

    /** Tiempos de UI */
    ux: Object.freeze({
      toastDurationSeconds: 5
    }),

    /** Paleta de colores para las pestañas (Tabs) de las hojas */
    tabColors: Object.freeze({
      config: "#38761d",     // Verde oscuro
      dashboard: "#1f4e78",  // Azul corporativo
      sales: "#6aa84f",      // Verde
      purchases: "#e69138",  // Naranja
      refunds: "#cc0000",    // Rojo
      expenses: "#f1c232",   // Amarillo
      log: "#666666"         // Gris
    }),

    /**
     * Perfiles de estilo para las cabeceras de las tablas (Fila 1 o 2).
     * Se mapean con la propiedad "format" definida en SYSTEM_SHEET_PROFILES.
     */
    headers: Object.freeze({
      default: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold" }),
      config: Object.freeze({ background: "#38761d", foreground: "#ffffff", weight: "bold" }),
      data: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold" }),
      log: Object.freeze({ background: "#666666", foreground: "#ffffff", weight: "bold" })
    }),

    cells: Object.freeze({
      input: Object.freeze({ background: "#fff2cc", foreground: "#000000", weight: "normal", italic: false }),
      label: Object.freeze({ background: "#ffffff", foreground: "#444444", weight: "bold", italic: false }),
      description: Object.freeze({ background: "#ffffff", foreground: "#999999", weight: "normal", italic: true })
    }),

    /** Estilos específicos para componentes del Dashboard */
    dashboard: Object.freeze({
      title: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold", size: 16 }),
      headerRow: Object.freeze({ background: "#d9ead3", foreground: "#000000", weight: "bold" }),
      lastSync: Object.freeze({ foreground: "#666666", size: 9 }),
      dataList: Object.freeze({ divider: "#e0e0e0" }),
      trafficLight: Object.freeze({
        danger: Object.freeze({ background: "#f4cccc", foreground: "#990000" }),
        warning: Object.freeze({ background: "#fce5cd", foreground: "#b45f06" }),
        success: Object.freeze({ background: "#d9ead3", foreground: "#274e13" })
      }),
      kpiCard: Object.freeze({
        background: "#ffffff",
        border: "#e0e0e0",
        titleText: "#666666",
        valueText: "#1f4e78"
      }),
      // ---> NUEVO: Tokens visuales centralizados para la Matriz
      matrixGrid: Object.freeze({
        headerBg: "#444444",
        headerText: "#ffffff",
        currentMonthBg: "#fff2cc",
        forecastMonthBg: "#d9eaf7",
        defaultMonthBg: "#f1f3f4",
        highlightBorder: "#000000",
        rowDivider: "#cccccc"
      })
    })
  });

  /**
   * Aplica el estilo visual a un rango de celdas basándose en la configuración de STYLES.
   * @param {GoogleAppsScript.Spreadsheet.Range} range - El rango de celdas a estilizar.
   * @param {string} [styleKey="default"] - La clave del estilo definido en STYLES.headers (ej. "config", "data").
   * @param {string} [overrideBackground=undefined] - Color hexadecimal para forzar el fondo (usado para sincronizar con la pestaña).
   * @return {GoogleAppsScript.Spreadsheet.Range|null} El rango modificado para encadenar métodos, o null si el rango es inválido.
   */
  const applyHeaderStyle = (range, styleKey = "default", overrideBackground) => {
    // Salvaguarda: si el rango no es válido, salimos silenciosamente
    if (!range || typeof range.setBackground !== "function") return null;

    // Resolutor de estilo seguro: si la clave no existe, cae en "default"
    const styleDefinition = TOKENS.headers[styleKey] || TOKENS.headers.default;

    return range
      .setBackground(overrideBackground || styleDefinition.background)
      .setFontColor(styleDefinition.foreground)
      .setFontWeight(styleDefinition.weight);
  };

  // Exponemos el diccionario de estilos y las funciones en un solo objeto global "Styles"
  return Object.freeze({
    canvas: TOKENS.canvas,
    format: TOKENS.format,
    ux: TOKENS.ux,
    tabColors: TOKENS.tabColors,
    headers: TOKENS.headers,
    cells: TOKENS.cells,
    dashboard: TOKENS.dashboard,
    applyHeaderStyle: applyHeaderStyle
  });
})();