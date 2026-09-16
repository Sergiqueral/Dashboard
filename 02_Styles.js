/**
 * @file 02_Styles.js
 * @description Nivel: Configuración (UI / Presentación)
 * Responsabilidad: Única fuente de verdad estética para los "Design Tokens" (colores corporativos,
 * tipografía, formatos de datos, layouts y estilos de componentes).
 * Color corporativo SERVEIX: #007da5
 * Patrón: Namespace (IIFE) inmutable con soporte de getters reactivos y compatibilidad V8/globalThis.
 * @namespace Styles
 */

const Styles = (function () {
  "use strict";

  /**
   * Limpia y extrae el símbolo de moneda de un valor de configuración (ej. "EUR (€)" -> "€", "USD ($)" -> "$").
   * @private
   * @param {*} raw - Valor en crudo de la moneda.
   * @return {string} Símbolo limpio (por defecto "€").
   */
  function cleanCurrencySymbol_(raw) {
    if (!raw || typeof raw !== "string") return "€";
    const trimmed = raw.trim();
    if (!trimmed) return "€";
    const match = trimmed.match(/\(([^)]+)\)/);
    if (match && match[1]) return match[1].trim();
    return trimmed;
  }

  // Extraemos el color base de la configuración global si existe (Principio DRY con 00_Config.js)
  const baseBrandColor =
    (typeof CONFIG !== "undefined" &&
      CONFIG.developer &&
      CONFIG.developer.brandColor) ||
    "#007da5";

  // ============================================================================
  // 1. PALETA MAESTRA SERVEIX (Design Tokens)
  // ============================================================================

  /**
   * @enum {Object} PALETTE
   * @description Paleta semántica y cromática del sistema.
   */
  const PALETTE = Object.freeze({
    /** @property {Object} brand - Identidad Corporativa SERVEIX dinámicamente enlazada */
    brand: Object.freeze({
      primary: baseBrandColor, // Enlazado a CONFIG.developer.brandColor
      primaryDark: "#005d7b", // Contraste / hover / encabezados oscuros
      primaryLight: "#e6f2f6", // Fondos suaves / selección / badges
      accent: "#00a3d7", // Cian complementario
    }),

    /**
     * @property {Object|null} partner
     * @description Metadatos y colores del partner. En arquitectura desacoplada,
     * usar Styles.getThemeFor(provider) para resolver temas basados en proveedor.
     */
    get partner() {
      return null;
    },

    /**
     * @property {string} activeBrandColor
     * @description Color de marca activo por defecto (fallback seguro sin acoplamiento).
     */
    get activeBrandColor() {
      return this.brand.primary;
    },

    /**
     * @property {string} activeBrandColorDark
     * @description Variante oscura del color de marca activo por defecto.
     */
    get activeBrandColorDark() {
      return this.brand.primaryDark;
    },

    /** @property {Object} neutral - Superficies, bordes y textos neutros */
    neutral: Object.freeze({
      canvas: "#f8fafc", // Fondo general del libro (Slate 50)
      surface: "#ffffff", // Superficie de tarjetas y tablas
      surfaceAlt: "#f1f5f9", // Filas alternas (zebra) / previsiones (Slate 100)
      border: "#e2e8f0", // Bordes sutiles de tarjetas (Slate 200)
      divider: "#cbd5e1", // Divisores de bloque (Slate 300)
      darkText: "#1e293b", // Texto principal (Slate 800)
      mutedText: "#64748b", // Texto secundario (Slate 500)
      lightText: "#94a3b8", // Metadata / notas (Slate 400)
      white: "#ffffff",
      black: "#000000",
    }),

    /** @property {Object} status - Semáforo operativo y alertas */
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

    /** @property {Object} tabs - Colores asociados a las pestañas de las hojas */
    tabs: Object.freeze({
      config: baseBrandColor, // Color Corporativo SERVEIX
      dashboard: baseBrandColor, // Color Corporativo SERVEIX
      sales: "#16a34a", // Verde Ingresos
      purchases: "#ea580c", // Naranja Compras
      refunds: "#dc2626", // Rojo Abonos
      expenses: "#d97706", // Ámbar Gastos
      log: "#64748b", // Gris Auditoría
      banks: baseBrandColor, // Color Corporativo SERVEIX
      team: "#d97706", // Ámbar Personal
      inventory: baseBrandColor, // Color Corporativo SERVEIX
    }),
  });

  // ============================================================================
  // 2. ESCALA TIPOGRÁFICA Y FUENTES
  // ============================================================================

  /**
   * @enum {Object} TYPOGRAPHY
   * @description Jerarquía y pesos tipográficos estándar.
   */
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

  // ============================================================================
  // 3. FORMATOS DE DATOS (Centralizados y Reactivos)
  // ============================================================================

  /**
   * @enum {Object} FORMATS
   * @description Patrones oficiales de formato numérico de Google Sheets.
   */
  const FORMATS = Object.freeze({
    number: "#,##0.00",
    integer: "#,##0",

    /**
     * @property {string} currency
     * @description Formato canónico de moneda por defecto (ej. `#,##0.00 "€"`).
     * En arquitectura desacoplada, usar Styles.getCurrencyFormat(symbol) para personalizar el símbolo.
     */
    get currency() {
      return getCurrencyFormat();
    },

    percentage: "0.00%",
    date: "dd/mm/yyyy",
    dateTime: "dd/mm/yyyy hh:mm",
    monthYear: "mmm-yy",
  });

  // ============================================================================
  // 4. TIEMPOS Y EXPERIENCIA DE USUARIO (UX)
  // ============================================================================

  /**
   * @enum {Object} UX
   * @description Temporizadores y duraciones estándar de interacción en interfaz.
   */
  const UX = Object.freeze({
    toastDurationSeconds: 4,
  });

  // ============================================================================
  // 5. TOKENS DE COMPONENTES
  // ============================================================================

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
        get background() {
          return PALETTE.activeBrandColor;
        },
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
          accent: baseBrandColor, // Color Corporativo SERVEIX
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
   * @function getSectionStyle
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
   * @function applyHeaderStyle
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

  /**
   * Genera el patrón de formato numérico de moneda para un símbolo específico.
   * @function getCurrencyFormat
   * @param {string} [symbol] - Símbolo de la divisa (ej. "$", "€", "USD").
   * @return {string} Cadena de formato compatible con Google Sheets (ej. `#,##0.00 "$"`)
   */
  const getCurrencyFormat = (symbol) => {
    const s = cleanCurrencySymbol_(
      symbol ||
        (typeof CONFIG !== "undefined" &&
        CONFIG.defaults &&
        CONFIG.defaults.currencySymbol
          ? CONFIG.defaults.currencySymbol
          : "€"),
    );
    return `#,##0.00 "${s}"`;
  };

  /**
   * Resuelve el tema visual corporativo para un proveedor o partner inyectado.
   * Patrón de Inversión de Control: recibe la entidad en lugar de buscarla globalmente.
   * @function getThemeFor
   * @param {Object} [providerOrPartner] - Objeto proveedor, adaptador, manifiesto o partner.
   * @return {Object} Tema visual inmutable con primary, primaryDark, primaryLight, accent y partner.
   */
  const getThemeFor = (providerOrPartner) => {
    const partner =
      (providerOrPartner &&
        (providerOrPartner.partner ||
          (typeof providerOrPartner.getManifest === "function" &&
            providerOrPartner.getManifest().partner))) ||
      providerOrPartner ||
      null;

    const brandColor =
      (partner &&
        typeof partner.brandColor === "string" &&
        partner.brandColor.trim()) ||
      PALETTE.brand.primary;

    const darkColor =
      (partner &&
        typeof (partner.secondaryColor || partner.brandColor) === "string" &&
        (partner.secondaryColor || partner.brandColor).trim()) ||
      PALETTE.brand.primaryDark;

    return Object.freeze({
      primary: brandColor,
      primaryDark: darkColor,
      primaryLight: PALETTE.brand.primaryLight,
      accent: PALETTE.brand.accent,
      partner: partner || null,
    });
  };

  // ============================================================================
  // 6. EXPOSICIÓN PÚBLICA PROTEGIDA (API de Styles)
  // ============================================================================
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

    // Funciones utilitarias (Inversión de Control)
    applyHeaderStyle: applyHeaderStyle,
    getSectionStyle: getSectionStyle,
    getCurrencyFormat: getCurrencyFormat,
    getThemeFor: getThemeFor,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.Styles = Styles;
}
