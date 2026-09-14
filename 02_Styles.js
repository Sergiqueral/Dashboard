/**
 * 02_Styles.js
 * Nivel: Configuración (UI / Presentación)
 * Responsabilidad: Única fuente de verdad estética para los "Design Tokens" (colores corporativos, tipografía, formatos, layouts).
 * Color corporativo SERVEIX: #007da5
 * Patrón: Namespace (IIFE) para aislamiento del ámbito global.
 */

const Styles = (function () {
  // 1. PALETA MAESTRA SERVEIX (Design Tokens)
  const PALETTE = Object.freeze({
    // Identidad Corporativa SERVEIX
    brand: Object.freeze({
      primary: "#007da5", // Azul Corporativo SERVEIX
      primaryDark: "#005d7b", // Contraste / hover / encabezados oscuros
      primaryLight: "#e6f2f6", // Fondos suaves / selección / badges
      accent: "#00a3d7", // Cian complementario
    }),

    // Colores y metadatos dinámicos del partner o conector ERP activo (si existe)
    get partner() {
      const active =
        typeof ProviderGateway !== "undefined" &&
        typeof ProviderGateway.getActiveProvider === "function"
          ? ProviderGateway.getActiveProvider()
          : null;
      return active && active.partner ? active.partner : null;
    },

    // Neutrales / Superficies
    neutral: Object.freeze({
      canvas: "#f8fafc", // Fondo general del libro
      surface: "#ffffff", // Superficie de tarjetas y tablas
      surfaceAlt: "#f1f5f9", // Filas alternas (zebra) / previsiones
      border: "#e2e8f0", // Bordes sutiles de tarjetas
      divider: "#cbd5e1", // Divisores de bloque
      darkText: "#1e293b", // Texto principal (Slate 800)
      mutedText: "#64748b", // Texto secundario (Slate 500)
      lightText: "#94a3b8", // Metadata / notas (Slate 400)
      white: "#ffffff",
      black: "#000000",
    }),

    // Estados / Semáforo Operativo
    status: Object.freeze({
      success: Object.freeze({
        bg: "#dcfce7",
        fg: "#15803d",
        border: "#86efac",
      }), // Verde
      warning: Object.freeze({
        bg: "#fef3c7",
        fg: "#b45309",
        border: "#fcd34d",
      }), // Ámbar
      danger: Object.freeze({
        bg: "#fee2e2",
        fg: "#b91c1c",
        border: "#fca5a5",
      }), // Rojo
    }),

    // Paleta para las pestañas de las hojas (Tabs)
    tabs: Object.freeze({
      config: "#007da5", // SERVEIX Blue
      dashboard: "#007da5", // SERVEIX Blue
      sales: "#16a34a", // Verde Ingresos
      purchases: "#ea580c", // Naranja Compras
      refunds: "#dc2626", // Rojo Abonos
      expenses: "#d97706", // Ámbar Gastos
      log: "#64748b", // Gris Auditoría
      banks: "#007da5", // SERVEIX Blue
      team: "#d97706", // Ámbar Personal
      inventory: "#007da5", // SERVEIX Blue
    }),
  });

  // 2. ESCALA TIPOGRÁFICA Y FUENTES
  const TYPOGRAPHY = Object.freeze({
    fontFamily: "Inter, Roboto, Arial, sans-serif",
    sizes: Object.freeze({
      hero: 20, // Métricas principales (KPI Card Big Number)
      title: 14, // Título principal de pantalla / Dashboard
      section: 11, // Títulos de secciones / widgets
      header: 10, // Encabezados de tabla y columnas
      body: 10, // Datos de celdas estándar
      small: 9, // Subtítulos, pies de tarjeta, metadata
      micro: 8, // Etiquetas compactas en KPIs comparativos
    }),
    weights: Object.freeze({
      bold: "bold",
      normal: "normal",
    }),
  });

  // 3. FORMATOS DE DATOS (Centralizados para todo el sistema)
  const FORMATS = Object.freeze({
    number: "#,##0.00",
    integer: "#,##0",
    currency: "#,##0.00 €",
    percentage: "0.00%",
    date: "dd/mm/yyyy",
    dateTime: "dd/mm/yyyy hh:mm",
    monthYear: "mmm-yy",
  });

  // 4. TIEMPOS Y UX
  const UX = Object.freeze({
    toastDurationSeconds: 4,
  });

  // 5. TOKENS DE COMPONENTES (Retrocompatibilidad total con el código existente)
  const TOKENS = Object.freeze({
    canvas: Object.freeze({
      background: PALETTE.neutral.canvas,
      gridWidth: 40,
      marginWidth: 20,
    }),

    format: FORMATS,
    ux: UX,
    tabColors: PALETTE.tabs,

    // Estilos de cabecera de tablas
    headers: Object.freeze({
      default: Object.freeze({
        background: PALETTE.brand.primary,
        foreground: PALETTE.neutral.white,
        weight: TYPOGRAPHY.weights.bold,
        size: TYPOGRAPHY.sizes.header,
      }),
      config: Object.freeze({
        background: PALETTE.brand.primary,
        foreground: PALETTE.neutral.white,
        weight: TYPOGRAPHY.weights.bold,
        size: TYPOGRAPHY.sizes.header,
      }),
      data: Object.freeze({
        background: PALETTE.brand.primary,
        foreground: PALETTE.neutral.white,
        weight: TYPOGRAPHY.weights.bold,
        size: TYPOGRAPHY.sizes.header,
      }),
      log: Object.freeze({
        background: PALETTE.neutral.mutedText,
        foreground: PALETTE.neutral.white,
        weight: TYPOGRAPHY.weights.bold,
        size: TYPOGRAPHY.sizes.header,
      }),
    }),

    // Estilos de celdas según tipo
    cells: Object.freeze({
      input: Object.freeze({
        background: "#fffbeb",
        foreground: PALETTE.neutral.darkText,
        weight: TYPOGRAPHY.weights.normal,
        italic: false,
        size: TYPOGRAPHY.sizes.body,
      }),
      label: Object.freeze({
        background: PALETTE.neutral.surface,
        foreground: PALETTE.neutral.darkText,
        weight: TYPOGRAPHY.weights.bold,
        italic: false,
        size: TYPOGRAPHY.sizes.body,
      }),
      description: Object.freeze({
        background: PALETTE.neutral.surface,
        foreground: PALETTE.neutral.mutedText,
        weight: TYPOGRAPHY.weights.normal,
        italic: true,
        size: TYPOGRAPHY.sizes.small,
      }),
    }),

    // Estilos específicos para componentes del Dashboard
    dashboard: Object.freeze({
      title: Object.freeze({
        background: PALETTE.brand.primary,
        foreground: PALETTE.neutral.white,
        weight: TYPOGRAPHY.weights.bold,
        size: TYPOGRAPHY.sizes.title,
      }),
      headerRow: Object.freeze({
        background: PALETTE.brand.primaryLight,
        foreground: PALETTE.brand.primaryDark,
        weight: TYPOGRAPHY.weights.bold,
        size: TYPOGRAPHY.sizes.header,
      }),
      lastSync: Object.freeze({
        foreground: PALETTE.neutral.mutedText,
        size: TYPOGRAPHY.sizes.small,
      }),
      dataList: Object.freeze({ divider: PALETTE.neutral.border }),
      trafficLight: Object.freeze({
        danger: Object.freeze({
          background: PALETTE.status.danger.bg,
          foreground: PALETTE.status.danger.fg,
        }),
        warning: Object.freeze({
          background: PALETTE.status.warning.bg,
          foreground: PALETTE.status.warning.fg,
        }),
        success: Object.freeze({
          background: PALETTE.status.success.bg,
          foreground: PALETTE.status.success.fg,
        }),
      }),
      kpiCard: Object.freeze({
        background: PALETTE.neutral.surface,
        border: PALETTE.neutral.border,
        titleText: PALETTE.neutral.mutedText,
        valueText: PALETTE.brand.primary, // #007da5 Corporativo SERVEIX
      }),
      kpiCompare: Object.freeze({
        background: PALETTE.neutral.surface,
        border: PALETTE.neutral.border,
        headerBg: PALETTE.brand.primaryLight,
        headerText: PALETTE.brand.primaryDark,
        headerBorder: PALETTE.neutral.divider,
      }),
      // Identidad cromática por sección del Dashboard (sobria, ejecutiva, no invasiva)
      sections: Object.freeze({
        default: Object.freeze({
          accent: PALETTE.brand.primary, // #007da5
          text: PALETTE.brand.primaryDark, // #005d7b
          bg: PALETTE.brand.primaryLight, // #e6f2f6
          border: PALETTE.neutral.border, // #e2e8f0
        }),
        LIQUIDEZ: Object.freeze({
          accent: "#007da5", // Azul SERVEIX
          text: "#005d7b",
          bg: "#eaf4f8", // Azul hielo sutil
          border: "#cbe3ed",
        }),
        PULSO: Object.freeze({
          accent: "#0f766e", // Verde azulado / Teal negocio
          text: "#115e59",
          bg: "#f0fdf9", // Menta suave
          border: "#bbf7d0",
        }),
        FISCAL: Object.freeze({
          accent: "#4338ca", // Índigo institucional
          text: "#3730a3",
          bg: "#eef2ff", // Índigo muy suave
          border: "#c7d2fe",
        }),
        SALIDAS: Object.freeze({
          accent: "#c2410c", // Naranja teja / Óxido costes
          text: "#9a3412",
          bg: "#fff7ed", // Melocotón suave
          border: "#fed7aa",
        }),
        PROYECCION: Object.freeze({
          accent: "#1e40af", // Azul marino proyección
          text: "#1e3a8a",
          bg: "#eff6ff", // Azul pálido
          border: "#bfdbfe",
        }),
      }),
      matrixGrid: Object.freeze({
        headerBg: PALETTE.brand.primary,
        headerText: PALETTE.neutral.white,
        currentMonthBg: PALETTE.brand.primaryLight,
        forecastMonthBg: PALETTE.neutral.surfaceAlt,
        defaultMonthBg: PALETTE.neutral.surface,
        highlightBorder: PALETTE.brand.primary,
        rowDivider: PALETTE.neutral.border,
      }),
      getSectionStyle: (key) => getSectionStyle(key),
    }),
  });

  /**
   * Resuelve los estilos visuales temáticos correspondientes a una sección del Dashboard.
   * @param {string} sectionKey - Clave, identificador o título de la sección.
   * @return {Object} Configuración cromática de la sección (accent, text, bg, border).
   */
  const getSectionStyle = (sectionKey) => {
    const sections = TOKENS.dashboard ? TOKENS.dashboard.sections : null;
    const defaultStyle = sections ? sections.default : PALETTE.brand;
    if (!sectionKey || !sections) return defaultStyle;
    const key = String(sectionKey).toUpperCase();
    if (
      key.includes("LIQUID") ||
      key.includes("SOLVENC") ||
      key.includes("SUPERVIV")
    ) {
      return sections.LIQUIDEZ || defaultStyle;
    }
    if (
      key.includes("PULSO") ||
      key.includes("DEVENGO") ||
      key.includes("RENTABIL")
    ) {
      return sections.PULSO || defaultStyle;
    }
    if (
      key.includes("FISCAL") ||
      key.includes("ACCI") ||
      key.includes("AEAT")
    ) {
      return sections.FISCAL || defaultStyle;
    }
    if (
      key.includes("SALIDA") ||
      key.includes("PAGO") ||
      key.includes("COSTE") ||
      key.includes("ACTIVIDAD")
    ) {
      return sections.SALIDAS || defaultStyle;
    }
    if (
      key.includes("PROYEC") ||
      key.includes("CASHFLOW") ||
      key.includes("MATRIC")
    ) {
      return sections.PROYECCION || defaultStyle;
    }
    return defaultStyle;
  };

  /**
   * Aplica el estilo visual a un rango de celdas basándose en la configuración de Styles.
   * @param {GoogleAppsScript.Spreadsheet.Range} range - El rango de celdas a estilizar.
   * @param {string} [styleKey="default"] - Clave del estilo en headers (ej. "config", "data").
   * @param {string} [overrideBackground] - Color hexadecimal para forzar el fondo (sincronizar con la pestaña).
   * @return {GoogleAppsScript.Spreadsheet.Range|null} El rango modificado para encadenar métodos.
   */
  const applyHeaderStyle = (
    range,
    styleKey = "default",
    overrideBackground,
  ) => {
    if (!range || typeof range.setBackground !== "function") return null;

    const styleDefinition = TOKENS.headers[styleKey] || TOKENS.headers.default;

    return range
      .setBackground(overrideBackground || styleDefinition.background)
      .setFontColor(styleDefinition.foreground)
      .setFontWeight(styleDefinition.weight);
  };

  // Exposición pública protegida
  return Object.freeze({
    // Tokens maestros directos
    theme: PALETTE.brand,
    palette: PALETTE,
    fonts: TYPOGRAPHY,
    format: FORMATS,
    ux: UX,

    // Compatibilidad completa con propiedades existentes
    canvas: TOKENS.canvas,
    tabColors: TOKENS.tabColors,
    headers: TOKENS.headers,
    cells: TOKENS.cells,
    dashboard: TOKENS.dashboard,

    // Funciones utilitarias
    applyHeaderStyle: applyHeaderStyle,
    getSectionStyle: getSectionStyle,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.Styles = Styles;
}
