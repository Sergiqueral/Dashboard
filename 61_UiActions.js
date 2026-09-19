/**
 * ============================================================================
 * 61_UiActions.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Interacción con el usuario (diálogos, toasts, alertas) y
 * protección de las acciones mediante middleware (Superadmin).
 * Patrón: Namespace (IIFE) + Puentes Globales para compatibilidad con Apps Script.
 * ============================================================================
 */

const UiActions = (function () {
  // ==========================================================================
  // UTILIDADES DE UI (Diálogos, Alertas, Toasts)
  // ==========================================================================

  /** Obtiene la interfaz solo cuando la ejecución tiene un usuario interactivo. */
  function getSafeUi() {
    try {
      return SpreadsheetApp.getUi();
    } catch (error) {
      return null; // Entorno Headless (Triggers de tiempo, etc.)
    }
  }

  /** Muestra un diálogo de confirmación (Sí/No). */
  function confirm(title, prompt) {
    const ui = getSafeUi();
    if (!ui) return false;
    const response = ui.alert(title, prompt, ui.ButtonSet.YES_NO);
    return response === ui.Button.YES;
  }

  /** Muestra una notificación temporal abajo a la derecha. */
  function showToast(message, title = "", timeoutSeconds = 5) {
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (ss && ss.toast) ss.toast(message, title, timeoutSeconds);
    } catch (error) {
      // Contexto headless, ignoramos silenciosamente
    }
  }

  /** Muestra un cuadro de diálogo informativo con un botón OK. */
  function showInfo(title, message) {
    const ui = getSafeUi();
    if (ui) ui.alert(title, message, ui.ButtonSet.OK);
  }

  /** Traduce el código de un SystemError a un título de diálogo comprensible. Sin código, usa un título genérico. */
  function describeErrorTitle_(error) {
    const code = error && error.code;
    if (
      typeof UiText !== "undefined" &&
      UiText.errors &&
      UiText.errors.titles
    ) {
      const titles = UiText.errors.titles;
      if (typeof ErrorCodes !== "undefined") {
        if (code === ErrorCodes.AUTH) return titles.auth;
        if (code === ErrorCodes.RATE_LIMIT) return titles.rateLimit;
        if (code === ErrorCodes.SERVER) return titles.server;
        if (code === ErrorCodes.NETWORK) return titles.network;
        if (code === ErrorCodes.TIMEOUT) return titles.timeout;
        if (code === ErrorCodes.VALIDATION) return titles.validation;
        if (code === ErrorCodes.ROLLBACK_FAILED) return titles.rollbackFailed;
      }
      return titles.default || "Error de sincronización";
    }

    const titlesByCode = {
      [ErrorCodes.AUTH]: "Acceso denegado",
      [ErrorCodes.RATE_LIMIT]: "Límite de la API alcanzado",
      [ErrorCodes.SERVER]: "El proveedor no responde",
      [ErrorCodes.NETWORK]: "Error de conexión",
      [ErrorCodes.TIMEOUT]: "Tiempo de ejecución agotado",
      [ErrorCodes.VALIDATION]: "Datos inesperados del proveedor",
      [ErrorCodes.ROLLBACK_FAILED]:
        "Error crítico: revisa los datos manualmente",
    };
    return titlesByCode[code] || "Error de sincronización";
  }

  /** Muestra un cuadro de diálogo solicitando texto al usuario. */
  function askText(title, prompt) {
    const ui = getSafeUi();
    if (!ui) return null;
    return ui.prompt(title, prompt, ui.ButtonSet.OK_CANCEL);
  }

  /** Recrea el menú delegando en el módulo MenuBuilder si existe. */
  function triggerMenuRebuild() {
    if (typeof MenuBuilder !== "undefined" && MenuBuilder.build) {
      MenuBuilder.build();
    } else if (typeof createMenu === "function") {
      createMenu(); // Fallback temporal
    }
  }

  // ==========================================================================
  // MIDDLEWARE DE SEGURIDAD
  // ==========================================================================

  /**
   * Middleware para proteger funciones. Pide contraseña antes de ejecutar el callback.
   *
   * @param {string} actionKey Clave registrada en Security.actions.
   * @param {Function} callback Función real a ejecutar si el acceso es concedido.
   * @return {*} El resultado del callback o false si se deniega el acceso.
   */
  function withSuperadmin(actionKey, callback) {
    const policy = Security.getAction(actionKey);
    if (!policy)
      throw new Error(`Acción no declarada en las políticas: ${actionKey}`);

    const ui = getSafeUi();
    if (!ui) {
      console.warn(
        `[SEGURIDAD] Intento bloqueado: automatización intentó ejecutar la acción protegida ${actionKey}.`,
      );
      return false;
    }

    const expectedPassword = SystemProperties.get(
      Security.settings.superadminPasswordProperty,
    );

    // Si no se configuró contraseña maestra en la instalación, no existen privilegios
    // de contraseña que exigir. Se ejecuta la acción directamente (las acciones críticas
    // o destructivas ya solicitan su propia confirmación estándar, ej: BORRAR TODO).
    if (!expectedPassword || !String(expectedPassword).trim()) {
      return callback();
    }

    const response = askText(
      UiText.dialogs.authorizationTitle,
      UiText.format(UiText.dialogs.authorizationPrompt, {
        action: policy.label,
      }),
    );

    if (!response || response.getSelectedButton() !== ui.Button.OK)
      return false;

    if (response.getResponseText() !== expectedPassword) {
      showInfo(
        UiText.dialogs.accessDeniedTitle,
        UiText.dialogs.accessDeniedMessage,
      );
      return false;
    }

    return callback();
  }

  // ==========================================================================
  // ORQUESTACIÓN DE ACCIONES DE MENÚ
  // ==========================================================================

  /**
   * Comprueba si un proveedor ERP requiere licencia comercial y está desbloqueado.
   * Si no lo está, consulta al gateway para verificar o desbloquear.
   */
  function ensureProviderLicense_(provider) {
    const mockId =
      (typeof MockProvider !== "undefined" && MockProvider.id) ||
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.DEFAULT_PROVIDER_ID) ||
      "MOCK_ERP";
    if (!provider || provider.id === mockId) return true;
    if (
      typeof ProviderGateway !== "undefined" &&
      ProviderGateway.isProviderUnlocked
    ) {
      return ProviderGateway.isProviderUnlocked(provider.id);
    }
    return true;
  }

  /**
   * Muestra todas las opciones de proveedor disponibles (incluido "Sistema vacío")
   * y pide al usuario que elija una. Detecta proveedores registrados y módulos
   * empaquetados en DynamicModulesFallback aún no inyectados.
   *
   * @return {Object|null} Objeto con { id, label, source, requiresLicense, provider, ... } o null si cancela.
   */
  function selectProvider() {
    const ui = getSafeUi();
    if (!ui) return null;

    // 1. Opción fija: Sistema vacío (desconectar proveedor)
    const cleanOption = {
      id: "CLEAN",
      label: "Sistema vacío",
      description:
        "Desconecta el proveedor y vacía los datos importados. Lo configurarás tú más adelante.",
      source: "builtin",
      requiresLicense: false,
      seedSampleData: false,
      provider: null,
    };

    // 2. Proveedores detectados (registrados + empaquetados no inyectados)
    const providerOptions = ProviderGateway.getAllAvailableOptions();

    // Reordenar: datos de ejemplo primero, luego ERP reales
    const sorted = providerOptions
      .filter(function (o) {
        return o.seedSampleData;
      })
      .concat(
        providerOptions.filter(function (o) {
          return !o.seedSampleData;
        }),
      );

    const allOptions = [cleanOption].concat(sorted);

    // 3. Construir menú textual
    const menuText = allOptions
      .map(function (opt, i) {
        const lock = opt.requiresLicense ? " 🔒" : "";
        const desc = opt.description ? " — " + opt.description : "";
        return i + 1 + ". " + opt.label + lock + desc;
      })
      .join("\n\n");

    const response = askText(
      "Cambiar o conectar proveedor",
      "Selecciona el origen de datos para tu Dashboard:\n\n" + menuText,
    );
    if (!response || response.getSelectedButton() !== ui.Button.OK) return null;

    const idx = parseInt(response.getResponseText().trim(), 10) - 1;
    const chosen = allOptions[idx];
    if (!chosen) {
      showInfo(
        "Selección inválida",
        "El número introducido no corresponde a ninguna opción.",
      );
      return null;
    }

    return chosen;
  }

  /** Genera los modos disponibles desde el registro de proveedores y pide uno al usuario. */
  function selectInstallMode() {
    const ui = getSafeUi();
    if (!ui) return null;

    const modes = [
      {
        mode: "CLEAN",
        label: UiText.dialogs.installModeCleanLabel || "Instalación limpia",
        description:
          UiText.dialogs.installModeCleanDesc ||
          "Sin datos ni proveedor. Lo configurarás tú más adelante.",
      },
    ].concat(ProviderGateway.getInstallationOptions());

    const menuText = modes
      .map(
        (option, index) =>
          `${index + 1}. ${option.label}: ${option.description}`,
      )
      .join("\n\n");

    let promptMessage = `${UiText.dialogs.installModePrompt}\n\n${menuText}`;

    // Si existen ofertas de conectores en la Valla Publicitaria, ofrecemos descubrirlas
    const availableOffers =
      typeof AdBillboard !== "undefined"
        ? AdBillboard.getAvailableOffers()
        : [];
    if (availableOffers.length > 1) {
      const optionNum = modes.length + 1;
      const offerNames = availableOffers.map((o) => o.name).join(", ");
      const marketplaceOption = `${optionNum}. 🚀 Descubrir Conectores ERP (${offerNames}): Sincroniza tus datos automáticamente con tu software de facturación (SERVEIX).`;
      promptMessage += `\n\n${marketplaceOption}`;
    }

    const response = askText(UiText.dialogs.installModeTitle, promptMessage);
    if (!response || response.getSelectedButton() !== ui.Button.OK) return null;

    const rawInput = response.getResponseText().trim();

    // Atajo para abrir la valla publicitaria / catálogo durante la instalación
    if (
      availableOffers.length > 0 &&
      (rawInput === String(modes.length + 1) ||
        rawInput.toUpperCase() === "OFERTAS" ||
        rawInput.toUpperCase() === "CONECTORES")
    ) {
      showMarketplace();
      return selectInstallMode();
    }

    const selectedOption = modes.find(
      (option, index) => rawInput === String(index + 1),
    );
    const chosenMode = selectedOption && selectedOption.mode;

    if (!chosenMode) {
      showInfo("Selección inválida", UiText.dialogs.installModeInvalid);
      return null;
    }

    return chosenMode;
  }

  function activateLicense() {
    return true;
  }

  // ==========================================================================
  // ASISTENTES MODALES VISUALES (HTML SERVICE)
  // ==========================================================================

  /**
   * Resuelve los colores semánticos para los asistentes modales interactivos.
   * @private
   */
  function resolveModalPalette_() {
    const palette =
      typeof Styles !== "undefined" && Styles.palette ? Styles.palette : null;
    return {
      brandPrimary:
        palette && palette.brand ? palette.brand.primary : "#007da5",
      brandPrimaryDark:
        palette && palette.brand ? palette.brand.primaryDark : "#005d7b",
      brandPrimaryLight:
        palette && palette.brand ? palette.brand.primaryLight : "#e6f2f6",
      neutralCanvas:
        palette && palette.neutral ? palette.neutral.canvas : "#f8fafc",
      neutralSurface:
        palette && palette.neutral ? palette.neutral.surface : "#ffffff",
      neutralSurfaceAlt:
        palette && palette.neutral ? palette.neutral.surfaceAlt : "#f1f5f9",
      neutralBorder:
        palette && palette.neutral ? palette.neutral.border : "#e2e8f0",
      neutralDivider:
        palette && palette.neutral ? palette.neutral.divider : "#cbd5e1",
      neutralDarkText:
        palette && palette.neutral ? palette.neutral.darkText : "#1e293b",
      neutralMutedText:
        palette && palette.neutral ? palette.neutral.mutedText : "#64748b",
      neutralLightText:
        palette && palette.neutral ? palette.neutral.lightText : "#94a3b8",
      neutralWhite:
        palette && palette.neutral ? palette.neutral.white : "#ffffff",
      statusSuccess:
        palette && palette.status
          ? palette.status.success
          : { bg: "#dcfce7", fg: "#15803d" },
      statusWarning:
        palette && palette.status
          ? palette.status.warning
          : { bg: "#fef3c7", fg: "#b45309" },
    };
  }

  /**
   * Estilos CSS comunes para los asistentes modales del sistema.
   * @private
   */
  function buildModalBaseStyles_(p) {
    return `
      * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      body { background: ${p.neutralCanvas}; color: ${p.neutralDarkText}; padding: 18px 20px; }
      .modal-header { margin-bottom: 12px; border-bottom: 1px solid ${p.neutralBorder}; padding-bottom: 10px; }
      .modal-header h2 { font-size: 1.12rem; font-weight: 700; color: ${p.neutralDarkText}; display: flex; align-items: center; gap: 8px; }
      .modal-header p { font-size: 0.81rem; color: ${p.neutralMutedText}; margin-top: 3px; line-height: 1.35; }
      .cards-container { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; max-height: 390px; overflow-y: auto; padding-right: 4px; }
      .opt-card { background: ${p.neutralSurface}; border-radius: 9px; padding: 12px 14px; border: 1px solid ${p.neutralBorder}; box-shadow: 0 1px 2px rgba(0,0,0,0.04); transition: border-color 0.2s, box-shadow 0.2s; }
      .opt-card:hover { border-color: ${p.brandPrimary}; box-shadow: 0 2px 6px rgba(0,125,165,0.1); }
      .opt-card-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px; }
      .opt-card-title { display: flex; align-items: center; gap: 6px; font-size: 0.92rem; font-weight: 700; color: ${p.neutralDarkText}; }
      .opt-symbol { font-size: 1.2rem; }
      .badge-status { font-size: 0.68rem; font-weight: 600; padding: 2px 7px; border-radius: 10px; text-transform: uppercase; }
      .badge-recommended { background: ${p.brandPrimaryLight}; color: ${p.brandPrimaryDark}; }
      .badge-demo { background: ${p.statusWarning.bg}; color: ${p.statusWarning.fg}; }
      .badge-marketplace { background: #f3e8ff; color: #7e22ce; }
      .badge-success { background: ${p.statusSuccess.bg}; color: ${p.statusSuccess.fg}; }
      .badge-locked { background: #fee2e2; color: #b91c1c; }
      .opt-card-desc { font-size: 0.8rem; color: ${p.neutralMutedText}; line-height: 1.35; margin-bottom: 10px; }
      .opt-card-footer { display: flex; justify-content: flex-end; align-items: center; gap: 8px; }
      .btn { padding: 7px 14px; border-radius: 6px; font-size: 0.8rem; font-weight: 600; cursor: pointer; border: none; display: inline-flex; align-items: center; gap: 5px; text-decoration: none; transition: background 0.2s, opacity 0.2s; }
      .btn:disabled { opacity: 0.6; cursor: not-allowed; }
      .btn-primary { background: ${p.brandPrimary}; color: ${p.neutralWhite}; }
      .btn-primary:hover:not(:disabled) { background: ${p.brandPrimaryDark}; }
      .btn-secondary { background: ${p.neutralSurfaceAlt}; color: ${p.neutralDarkText}; border: 1px solid ${p.neutralDivider}; }
      .btn-secondary:hover:not(:disabled) { background: ${p.neutralBorder}; }
      .btn-accent { background: #7e22ce; color: ${p.neutralWhite}; }
      .btn-accent:hover:not(:disabled) { background: #6b21a8; }
      .password-section {
        background: linear-gradient(135deg, #f0f9ff 0%, #ffffff 100%);
        border: 1.5px solid #7dd3fc;
        border-left: 5px solid #0284c7;
        border-radius: 9px;
        padding: 12px 14px;
        margin-bottom: 12px;
        box-shadow: 0 2px 6px rgba(2, 132, 199, 0.08);
      }
      .password-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 4px;
      }
      .password-label {
        font-size: 0.86rem;
        font-weight: 700;
        color: #0369a1;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .password-tag {
        font-size: 0.66rem;
        font-weight: 700;
        background: #e0f2fe;
        color: #0284c7;
        padding: 2px 8px;
        border-radius: 10px;
        border: 1px solid #bae6fd;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .password-desc {
        font-size: 0.77rem;
        color: #475569;
        line-height: 1.35;
        margin-bottom: 8px;
      }
      .password-input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
      }
      .password-input {
        width: 100%;
        padding: 7px 36px 7px 10px;
        border: 1.5px solid #94a3b8;
        border-radius: 6px;
        font-size: 0.84rem;
        background: #ffffff;
        color: #1e293b;
        outline: none;
        transition: border-color 0.2s, box-shadow 0.2s;
      }
      .password-input:focus {
        border-color: #0284c7;
        box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15);
      }
      .password-toggle-btn {
        position: absolute;
        right: 8px;
        background: none;
        border: none;
        cursor: pointer;
        font-size: 1rem;
        color: #64748b;
        padding: 2px;
        display: flex;
        align-items: center;
      }
      .password-help {
        font-size: 0.72rem;
        color: #64748b;
        margin-top: 5px;
        display: block;
        line-height: 1.3;
      }
      .loading-overlay { display: none; text-align: center; padding: 20px; background: rgba(255,255,255,0.92); border-radius: 10px; position: fixed; inset: 0; align-items: center; justify-content: center; flex-direction: column; gap: 10px; z-index: 100; }
      .loading-overlay.active { display: flex; }
      .spinner { width: 28px; height: 28px; border: 3px solid ${p.brandPrimaryLight}; border-top-color: ${p.brandPrimary}; border-radius: 50%; animation: spin 0.8s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
      .error-banner { display: none; background: #fee2e2; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-size: 0.8rem; margin-bottom: 12px; border: 1px solid #f87171; }
    `;
  }

  /**
   * Genera el contenido HTML para el Asistente Modal de Instalación.
   * @return {string}
   */
  function buildInstallModalHtml_() {
    const p = resolveModalPalette_();

    const providerOptions =
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.getInstallationOptions === "function"
        ? ProviderGateway.getInstallationOptions()
        : [];

    const availableOffers =
      typeof AdBillboard !== "undefined" &&
      typeof AdBillboard.getAvailableOffers === "function"
        ? AdBillboard.getAvailableOffers()
        : [];

    const isStelInstalled =
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.hasProvider === "function" &&
      ProviderGateway.hasProvider("STEL_ORDER");

    let providerCardsHtml = "";
    if (providerOptions.length > 0) {
      providerCardsHtml = providerOptions
        .map(function (opt) {
          const isDemo =
            opt.mode === "MOCK_ERP" ||
            opt.mode === "MOCK" ||
            (opt.label && opt.label.toLowerCase().includes("ejemplo"));
          const badgeClass = isDemo ? "badge-demo" : "badge-recommended";
          const badgeLabel = isDemo
            ? UiText.dialogs.installModalDemoBadge || "Recomendado para evaluar"
            : "Conector ERP";
          const btnClass = isDemo ? "btn-secondary" : "btn-primary";
          const symbol = isDemo ? "🧪" : "🔌";
          const cardBorder = isDemo ? "border-left: 3px solid #f59e0b;" : "";
          const desc = isDemo
            ? UiText.dialogs.installModalDemoDesc ||
              opt.description ||
              "Crea una empresa demo para probar el sistema («InnovaCloud Soluciones S.L.») con más de 1 año de vida: 43 facturas de ventas, 24 compras y gastos operativos, 5 empleados con nóminas y pagas extra, 6 cuentas bancarias con conciliación y previsión de tesorería a 12 meses."
            : opt.description || "";
          const btnText = isDemo
            ? UiText.dialogs.installModalDemoButton ||
              "🧪 Instalar Empresa Demo"
            : `${symbol} Instalar ${opt.label}`;

          return `
            <div class="opt-card" style="${cardBorder}">
              <div class="opt-card-header">
                <div class="opt-card-title">
                  <span class="opt-symbol">${symbol}</span>
                  <span>${opt.label}</span>
                </div>
                <span class="badge-status ${badgeClass}">${badgeLabel}</span>
              </div>
              <p class="opt-card-desc">${desc}</p>
              <div class="opt-card-footer">
                <button class="btn ${btnClass}" onclick="install('${opt.mode}')">
                  ${btnText}
                </button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    let stelPromoCardHtml = "";
    if (!isStelInstalled) {
      stelPromoCardHtml = `
        <div class="opt-card" style="border-left: 3px solid #FD6C00;">
          <div class="opt-card-header">
            <div class="opt-card-title">
              <span class="opt-symbol">🦍</span>
              <span>${UiText.dialogs.installModalStelTitle || "STEL Order (Conector Oficial SERVEIX)"}</span>
            </div>
            <span class="badge-status" style="background:#fff3e8; color:#d95a00; border:1px solid #fed7aa; font-weight:700;">
              ${UiText.dialogs.installModalStelBadge || "10 € / Licencia requerida"}
            </span>
          </div>
          <p class="opt-card-desc">
            ${UiText.dialogs.installModalStelDesc || "Sincroniza en tiempo real tus facturas, recibos de clientes, proveedores y tesorería directamente desde tu cuenta de STEL Order."}
          </p>
          <div style="background:#fff7ed; border-radius:6px; border:1px solid #ffedd5; padding:8px 10px; margin-bottom:10px; font-size:0.77rem; color:#9a3412; line-height:1.35;">
            <strong>⚠️ Licencia comercial requerida:</strong> ${UiText.dialogs.installModalStelWarning || "Para conectar tus datos reales de STEL Order debes adquirir la licencia oficial por 10 € (pago único de por vida con soporte) en serveix.me o introducir una clave de licencia válida si ya dispones de una."}
          </div>
          <div class="opt-card-footer" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <a href="https://www.serveix.me" target="_blank" class="btn" style="background:#ffedd5; color:#c2410c; border:1px solid #fdba74; font-size:0.75rem; text-decoration:none;">
              ${UiText.dialogs.installModalStelBuyButton || "🛒 Comprar Licencia (10 €)"}
            </a>
            <button class="btn" style="background:#FD6C00; color:#ffffff; font-weight:700;" onclick="toggleStelBox()">
              ${UiText.dialogs.installModalStelButton || "🦍 Instalar con datos de STEL Order"}
            </button>
          </div>

          <div id="stelLicenseBox" style="display:none; margin-top:10px; padding:10px 12px; background:#faf5ff; border:1px solid #e9d5ff; border-radius:7px;">
            <div style="font-size:0.78rem; font-weight:700; color:#581c87; margin-bottom:4px;">
              🔑 Clave de Licencia de STEL Order:
            </div>
            <div style="display:flex; gap:6px; margin-bottom:4px;">
              <input type="text" id="stelLicenseKey" placeholder="STEL-XXXX-XXXX o STEL-0000-0000-0000" onkeydown="if(event.key==='Enter'){event.preventDefault(); installStelOrderWithKey();}" style="flex:1; padding:6px 9px; font-size:0.8rem; border:1px solid #c084fc; border-radius:5px; text-transform:uppercase; outline:none;" />
              <button type="button" class="btn" style="background:#7e22ce; color:#fff;" onclick="installStelOrderWithKey()">
                Validar e Instalar
              </button>
            </div>
            <small style="font-size:0.7rem; color:#6b21a8;">
              Introduce la clave recibida tras comprar en <strong>serveix.me</strong> (o <code>STEL-0000-0000-0000</code> para test).
            </small>
          </div>
        </div>
      `;
    }

    let marketplaceCardHtml = "";
    if (availableOffers.length > 0) {
      const offerNames = availableOffers
        .map(function (o) {
          return o.name;
        })
        .join(", ");
      marketplaceCardHtml = `
        <div class="opt-card" style="border-left: 3px solid #7e22ce;">
          <div class="opt-card-header">
            <div class="opt-card-title">
              <span class="opt-symbol">🚀</span>
              <span>Conectores ERP y Extensiones Oficiales</span>
            </div>
            <span class="badge-status badge-marketplace">Sincronización</span>
          </div>
          <p class="opt-card-desc">
            Sincroniza tus cobros, pagos y facturas en tiempo real con tu software de facturación (${offerNames}) mediante los conectores desarrollados por SERVEIX.
          </p>
          <div class="opt-card-footer">
            <button class="btn btn-accent" onclick="openMarketplace()">
              🛒 Explorar Catálogo de Conectores
            </button>
          </div>
        </div>
      `;
    }

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <base target="_top">
          <style>${buildModalBaseStyles_(p)}</style>
        </head>
        <body>
          <div class="modal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.15rem;">📊</span>
              <span style="font-size:1.05rem; font-weight:700; color:${p.neutralDarkText};">
                Bienvenido a la Configuración de tu Dashboard
              </span>
            </div>
            <p>${UiText.dialogs.installModalSubtitle || "Selecciona cómo deseas inicializar tu panel de control financiero:"}</p>
          </div>

          <div id="errorBanner" class="error-banner"></div>

          <div class="cards-container">
            <!-- Opción: Instalación Limpia -->
            <div class="opt-card" style="border-left: 3px solid ${p.brandPrimary};">
              <div class="opt-card-header">
                <div class="opt-card-title">
                  <span class="opt-symbol">🌱</span>
                  <span>${UiText.dialogs.installModalCleanTitle || "Instalación en Blanco"}</span>
                </div>
                <span class="badge-status badge-recommended">${UiText.dialogs.installModalCleanBadge || "Comenzar desde cero"}</span>
              </div>
              <p class="opt-card-desc">
                ${UiText.dialogs.installModalCleanDesc || "Estructura completa de tesorería y finanzas sin datos ficticios ni proveedor. Ideal para introducir tus datos manualmente o conectar tu software más adelante."}
              </p>
              <div class="opt-card-footer">
                <button class="btn btn-primary" onclick="install('CLEAN')">
                  ${UiText.dialogs.installModalCleanButton || "🌱 Comenzar en Blanco"}
                </button>
              </div>
            </div>

            ${providerCardsHtml}
            ${stelPromoCardHtml}
            ${marketplaceCardHtml}
          </div>

          <!-- Sección Contraseña Opcional Mejorada -->
          <div class="password-section">
            <div class="password-header">
              <label class="password-label" for="masterPassword">
                🛡️ ${UiText.dialogs.installModalPasswordLabel || "Contraseña Maestra de Seguridad"}
              </label>
              <span class="password-tag">${UiText.dialogs.installModalPasswordBadge || "Opcional pero Recomendada"}</span>
            </div>
            <p class="password-desc">
              ${UiText.dialogs.installModalPasswordDesc || "Protege el Dashboard contra desinstalaciones accidentales, borrado de fórmulas y reseteo no autorizado si compartes esta hoja con otros usuarios."}
            </p>
            <div class="password-input-wrapper">
              <input type="password" id="masterPassword" class="password-input" placeholder="${UiText.dialogs.installModalPasswordPlaceholder || "Escribe una contraseña maestra o déjala vacía..."}" />
              <button type="button" class="password-toggle-btn" onclick="togglePasswordVisibility()" title="Mostrar u ocultar contraseña">
                👁️
              </button>
            </div>
            <span class="password-help">
              💡 ${UiText.dialogs.installModalPasswordHelp || "Si la dejas en blanco, cualquier usuario con acceso de edición al documento podrá realizar operaciones de mantenimiento."}
            </span>
          </div>

          <!-- Spinner de carga -->
          <div id="loadingOverlay" class="loading-overlay">
            <div class="spinner"></div>
            <div id="loadingText" style="font-size:0.9rem; font-weight:600; color:${p.neutralDarkText};">
              ${UiText.dialogs.installModalInstalling || "Instalando sistema..."}
            </div>
            <small style="color:${p.neutralMutedText};">Por favor espera unos segundos mientras se crea la estructura.</small>
          </div>

          <script>
            function install(mode) {
              var pwdInput = document.getElementById("masterPassword");
              var pwd = pwdInput ? pwdInput.value : "";
              setLoading(true, "${UiText.dialogs.installModalInstalling || "Instalando sistema..."}");
              google.script.run
                .withSuccessHandler(function(res) {
                  if (res === true) {
                    google.script.host.close();
                  } else {
                    setLoading(false);
                  }
                })
                .withFailureHandler(function(err) {
                  setLoading(false);
                  showError(err.message || String(err));
                })
                .uiExecuteInstallation(mode, pwd);
            }

            function toggleStelBox() {
              var box = document.getElementById("stelLicenseBox");
              if (!box) return;
              if (box.style.display === "none" || box.style.display === "") {
                box.style.display = "block";
                var input = document.getElementById("stelLicenseKey");
                if (input) input.focus();
                box.scrollIntoView({ behavior: "smooth", block: "nearest" });
              } else {
                installStelOrderWithKey();
              }
            }

            function installStelOrderWithKey() {
              var keyInput = document.getElementById("stelLicenseKey");
              var key = keyInput ? keyInput.value.trim() : "";
              if (!key) {
                showError("⚠️ Para instalar con STEL Order debes introducir una clave de licencia válida o adquirirla por 10 € en https://www.serveix.me (atajo de prueba: STEL-0000-0000-0000).");
                var box = document.getElementById("stelLicenseBox");
                if (box) box.style.display = "block";
                if (keyInput) keyInput.focus();
                return;
              }
              var pwdInput = document.getElementById("masterPassword");
              var pwd = pwdInput ? pwdInput.value : "";
              setLoading(true, "Validando licencia de STEL Order e instalando...");
              google.script.run
                .withSuccessHandler(function(res) {
                  if (res === true) {
                    google.script.host.close();
                  } else {
                    setLoading(false);
                  }
                })
                .withFailureHandler(function(err) {
                  setLoading(false);
                  showError(err.message || String(err));
                })
                .uiInstallWithStelOrder(key, pwd);
            }

            function togglePasswordVisibility() {
              var pwd = document.getElementById("masterPassword");
              if (pwd) {
                pwd.type = pwd.type === "password" ? "text" : "password";
              }
            }

            function openMarketplace() {
              google.script.run.uiShowMarketplace();
              google.script.host.close();
            }

            function setLoading(active, text) {
              var ov = document.getElementById("loadingOverlay");
              if (text) document.getElementById("loadingText").innerText = text;
              if (active) ov.classList.add("active");
              else ov.classList.remove("active");
              var btns = document.querySelectorAll(".btn");
              btns.forEach(function(b) { b.disabled = active; });
            }

            function showError(msg) {
              var b = document.getElementById("errorBanner");
              if (b) {
                b.innerText = msg;
                b.style.display = "block";
              }
            }
          </script>
        </body>
      </html>
    `;
  }

  /**
   * Genera el contenido HTML para el Asistente Modal de Selección / Cambio de Proveedor.
   * @return {string}
   */
  function buildProviderModalHtml_() {
    const p = resolveModalPalette_();

    const providerOptions =
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.getAllAvailableOptions === "function"
        ? ProviderGateway.getAllAvailableOptions()
        : [];

    const activeProvider =
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.getActiveProvider === "function"
        ? ProviderGateway.getActiveProvider()
        : null;
    const activeId = activeProvider ? activeProvider.id : "CLEAN";

    const cardsHtml = providerOptions
      .map(function (opt) {
        const isActive = opt.id === activeId;
        const isMock =
          opt.seedSampleData || opt.id === "MOCK_ERP" || opt.id === "MOCK";
        const isUnlocked =
          typeof ProviderGateway !== "undefined" &&
          typeof ProviderGateway.isProviderUnlocked === "function"
            ? ProviderGateway.isProviderUnlocked(opt.id)
            : !opt.requiresLicense;

        let badgeClass = "badge-recommended";
        let badgeText = "Disponible";

        if (isActive) {
          badgeClass = "badge-success";
          badgeText = UiText.dialogs.providerModalActiveBadge || "Activo";
        } else if (isMock) {
          badgeClass = "badge-demo";
          badgeText = "Datos Demo";
        } else if (opt.requiresLicense && !isUnlocked) {
          badgeClass = "badge-locked";
          badgeText =
            UiText.dialogs.providerModalLockedBadge || "Requiere Licencia";
        } else if (isUnlocked && !isMock) {
          badgeClass = "badge-success";
          badgeText =
            UiText.dialogs.providerModalLicensedBadge || "Licencia Activa";
        }

        let actionButton = "";
        const symbol = isMock ? "🧪" : "🔌";

        if (opt.requiresLicense && !isUnlocked) {
          actionButton = `
            <button class="btn btn-primary" onclick="activateLicense('${opt.id}')">
              🔑 Activar Licencia
            </button>
          `;
        } else {
          const btnClass = isActive ? "btn-secondary" : "btn-primary";
          const btnText = isActive
            ? `✅ ${opt.label} (Ya Activo)`
            : `${symbol} Conectar ${opt.label}`;
          actionButton = `
            <button class="btn ${btnClass}" onclick="reconfigure('${opt.id}')">
              ${btnText}
            </button>
          `;
        }

        return `
          <div class="opt-card" style="${isActive ? "border-color: " + p.brandPrimary + "; background: " + p.brandPrimaryLight + "15;" : ""}">
            <div class="opt-card-header">
              <div class="opt-card-title">
                <span class="opt-symbol">${symbol}</span>
                <span>${opt.label}</span>
              </div>
              <span class="badge-status ${badgeClass}">${badgeText}</span>
            </div>
            <p class="opt-card-desc">${opt.description || ""}</p>
            <div class="opt-card-footer">
              ${actionButton}
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <base target="_top">
          <style>${buildModalBaseStyles_(p)}</style>
        </head>
        <body>
          <div class="modal-header">
            <h2>🔌 ${UiText.dialogs.providerModalTitle || "Conectar o Cambiar Proveedor"}</h2>
            <p>${UiText.dialogs.providerModalSubtitle || "Selecciona el origen de transacciones para tu Dashboard financiero:"}</p>
          </div>

          <div id="errorBanner" class="error-banner"></div>

          <div class="cards-container">
            <!-- Opción: Sistema Vacío (Desconectar) -->
            <div class="opt-card">
              <div class="opt-card-header">
                <div class="opt-card-title">
                  <span class="opt-symbol">🌱</span>
                  <span>${UiText.dialogs.providerModalCleanTitle || "Sistema Vacío (Sin Conector)"}</span>
                </div>
                <span class="badge-status ${activeId === "CLEAN" ? "badge-success" : "badge-recommended"}">
                  ${activeId === "CLEAN" ? "Activo" : "Manual"}
                </span>
              </div>
              <p class="opt-card-desc">
                ${UiText.dialogs.providerModalCleanDesc || "Desconecta el proveedor activo y gestiona tus transacciones manualmente sin sincronización externa."}
              </p>
              <div class="opt-card-footer">
                <button class="btn btn-secondary" onclick="reconfigure('CLEAN')">
                  ${UiText.dialogs.providerModalCleanButton || "🌱 Desconectar Proveedor"}
                </button>
              </div>
            </div>

            ${cardsHtml}

            <!-- Tarjeta Marketplace -->
            <div class="opt-card" style="border-left: 3px solid #7e22ce;">
              <div class="opt-card-header">
                <div class="opt-card-title">
                  <span class="opt-symbol">🚀</span>
                  <span>Catálogo de Conectores ERP y Extensiones</span>
                </div>
                <span class="badge-status badge-marketplace">SERVEIX</span>
              </div>
              <p class="opt-card-desc">
                Explora los conectores disponibles en SERVEIX para integrar automáticamente tu software de facturación.
              </p>
              <div class="opt-card-footer">
                <button class="btn btn-accent" onclick="openMarketplace()">
                  🛒 Explorar Catálogo
                </button>
              </div>
            </div>
          </div>

          <!-- Spinner de carga -->
          <div id="loadingOverlay" class="loading-overlay">
            <div class="spinner"></div>
            <div id="loadingText" style="font-size:0.9rem; font-weight:600; color:${p.neutralDarkText};">
              ${UiText.dialogs.providerModalConfiguring || "Configurando proveedor..."}
            </div>
            <small style="color:${p.neutralMutedText};">Por favor espera unos segundos.</small>
          </div>

          <script>
            function reconfigure(providerId) {
              setLoading(true, "${UiText.dialogs.providerModalConfiguring || "Configurando proveedor..."}");
              google.script.run
                .withSuccessHandler(function(res) {
                  google.script.host.close();
                })
                .withFailureHandler(function(err) {
                  setLoading(false);
                  showError(err.message || String(err));
                })
                .uiExecuteReconfigure(providerId);
            }

            function activateLicense(providerId) {
              google.script.run.uiInstallExternalModule(undefined, providerId);
              google.script.host.close();
            }

            function openMarketplace() {
              google.script.run.uiShowMarketplace();
              google.script.host.close();
            }

            function setLoading(active, text) {
              var ov = document.getElementById("loadingOverlay");
              if (text) document.getElementById("loadingText").innerText = text;
              if (active) ov.classList.add("active");
              else ov.classList.remove("active");
              var btns = document.querySelectorAll(".btn");
              btns.forEach(function(b) { b.disabled = active; });
            }

            function showError(msg) {
              var b = document.getElementById("errorBanner");
              if (b) {
                b.innerText = msg;
                b.style.display = "block";
              }
            }
          </script>
        </body>
      </html>
    `;
  }

  /**
   * Abre la ventana modal interactiva del Asistente de Instalación del Dashboard.
   * @return {boolean}
   */
  function showInstallModal() {
    if (Core.isSystemInstalled()) {
      triggerMenuRebuild();
      showInfo(
        UiText.dialogs.alreadyInstalledTitle,
        UiText.dialogs.alreadyInstalledMessage,
      );
      return false;
    }

    const ui = getSafeUi();
    if (!ui) return false;

    if (
      typeof HtmlService === "undefined" ||
      typeof HtmlService.createHtmlOutput !== "function"
    ) {
      return installSystem();
    }

    const htmlOutput = HtmlService.createHtmlOutput(buildInstallModalHtml_())
      .setWidth(620)
      .setHeight(690)
      .setTitle(
        UiText.dialogs.installModalTitle || "🚀 Asistente de Instalación",
      );

    ui.showModalDialog(
      htmlOutput,
      UiText.dialogs.installModalTitle || "🚀 Asistente de Instalación",
    );
    return true;
  }

  /**
   * Abre la ventana modal interactiva para seleccionar o cambiar de proveedor ERP.
   * @return {boolean}
   */
  function showProviderModal() {
    const ui = getSafeUi();
    if (!ui) return false;

    if (
      typeof HtmlService === "undefined" ||
      typeof HtmlService.createHtmlOutput !== "function"
    ) {
      return reconfigureSystem();
    }

    const htmlOutput = HtmlService.createHtmlOutput(buildProviderModalHtml_())
      .setWidth(580)
      .setHeight(600)
      .setTitle(UiText.dialogs.providerModalTitle || "🔌 Conectar Proveedor");

    ui.showModalDialog(
      htmlOutput,
      UiText.dialogs.providerModalTitle || "🔌 Conectar Proveedor",
    );
    return true;
  }

  /**
   * Rutina técnica de ejecución de instalación.
   * @private
   */
  function executeInstallation_(installMode, password) {
    if (Core.isSystemInstalled()) {
      triggerMenuRebuild();
      showInfo(
        UiText.dialogs.alreadyInstalledTitle,
        UiText.dialogs.alreadyInstalledMessage,
      );
      return false;
    }

    const trimmedPassword =
      password && typeof password === "string" ? password.trim() : "";
    if (trimmedPassword) {
      SystemProperties.set({
        [Security.settings.superadminPasswordProperty]: trimmedPassword,
      });
    }

    try {
      const isDone = Installation.performInstallation("INSTALL", installMode, {
        skipConfirm: true,
      });
      if (!isDone) {
        if (trimmedPassword) {
          SystemProperties.remove([
            Security.settings.superadminPasswordProperty,
          ]);
        }
        return false;
      }
      triggerMenuRebuild();
      if (typeof showToast === "function") {
        showToast(
          UiText.dialogs.installCleanDoneTitle || "Instalación completada",
          "SERVEIX",
          5,
        );
      }
      return true;
    } catch (error) {
      if (trimmedPassword) {
        SystemProperties.remove([Security.settings.superadminPasswordProperty]);
      }
      throw error;
    }
  }

  /**
   * Instala el sistema activando y conectando el conector oficial de STEL Order
   * mediante validación de clave de licencia (o atajo de prueba).
   *
   * @param {string} licenseKey Clave de licencia comercial de SERVEIX o clave de test.
   * @param {string} [masterPassword] Contraseña maestra opcional.
   * @return {boolean}
   */
  function installWithStelOrder(licenseKey, masterPassword) {
    const key = licenseKey ? String(licenseKey).trim().toUpperCase() : "";
    if (!key) {
      throw new Error(
        "Para instalar con STEL Order debes introducir una clave de licencia comercial (o clave de test STEL-0000-0000-0000) adquirida por 10 € en https://www.serveix.me.",
      );
    }

    if (Core.isSystemInstalled()) {
      triggerMenuRebuild();
      showInfo(
        UiText.dialogs.alreadyInstalledTitle,
        UiText.dialogs.alreadyInstalledMessage,
      );
      return false;
    }

    const isTestKey =
      (typeof ProviderGateway !== "undefined" &&
        typeof ProviderGateway.isTestLicenseKey === "function" &&
        ProviderGateway.isTestLicenseKey(key)) ||
      key === "STEL-0000-0000-0000" ||
      key === "TEST-0000-0000-0000";

    let moduleCode =
      typeof DynamicModulesFallback !== "undefined" &&
      typeof DynamicModulesFallback.getModuleCode === "function"
        ? DynamicModulesFallback.getModuleCode("STEL_ORDER")
        : typeof getStelOrderAdapterCode_ === "function"
          ? getStelOrderAdapterCode_()
          : null;

    if (isTestKey) {
      if (typeof ProviderGateway !== "undefined") {
        if (moduleCode) {
          ProviderGateway.registerDynamicModule("STEL_ORDER", moduleCode);
        }
        ProviderGateway.unlockProvider("STEL_ORDER", key);
      }
    } else {
      let validated = false;
      try {
        const serverUrl =
          (typeof CONFIG !== "undefined" &&
            CONFIG.developer &&
            CONFIG.developer.licenseServerUrl) ||
          (typeof SystemProperties !== "undefined"
            ? SystemProperties.get("SERVEIX_LICENSE_SERVER_URL")
            : null);

        if (serverUrl && typeof UrlFetchApp !== "undefined") {
          const fullUrl =
            serverUrl +
            (serverUrl.includes("?") ? "&" : "?") +
            "action=verifyLicense&licenseKey=" +
            encodeURIComponent(key) +
            "&moduleId=STEL_ORDER";
          const resp = UrlFetchApp.fetch(fullUrl, { muteHttpExceptions: true });
          if (resp.getResponseCode() === 200) {
            const payload = JSON.parse(resp.getContentText());
            if (payload && payload.valid) {
              validated = true;
              if (payload.code) moduleCode = payload.code;
            }
          }
        }
      } catch (_) {}

      if (!validated && !moduleCode) {
        throw new Error(
          "Clave de licencia no reconocida. Para usar STEL Order adquiere tu conector oficial por 10 € en https://www.serveix.me o introduce una clave válida.",
        );
      }

      if (typeof ProviderGateway !== "undefined") {
        if (moduleCode) {
          ProviderGateway.registerDynamicModule("STEL_ORDER", moduleCode);
        }
        ProviderGateway.unlockProvider("STEL_ORDER", key);
      }
    }

    return executeInstallation_("PROVIDER:STEL_ORDER", masterPassword);
  }

  /**
   * Orquestador de instalación del sistema.
   * Soporta invocación directa (explicitMode), modal HTML interactivo o fallback CLI.
   *
   * @param {string} [explicitMode] Modo de instalación opcional.
   * @param {string} [password] Contraseña maestra opcional.
   * @return {boolean}
   */
  function installSystem(explicitMode, password) {
    if (Core.isSystemInstalled()) {
      triggerMenuRebuild();
      showInfo(
        UiText.dialogs.alreadyInstalledTitle,
        UiText.dialogs.alreadyInstalledMessage,
      );
      return false;
    }

    // 1. Invocación con modo explícito (ej. desde el modal HTML interactivo o tests)
    if (explicitMode) {
      return executeInstallation_(explicitMode, password);
    }

    // 2. Si HtmlService está disponible en el entorno interactivo de Google Apps Script, abrir modal visual
    if (
      typeof HtmlService !== "undefined" &&
      typeof HtmlService.createHtmlOutput === "function"
    ) {
      return showInstallModal();
    }

    // 3. Fallback retrocompatible para entornos sin HtmlService (CLI / tests)
    const ui = getSafeUi();
    if (!ui) return false;

    const installMode = selectInstallMode();
    if (!installMode) return false;

    let newPassword = "";
    const response = askText(
      UiText.dialogs.setPasswordTitle,
      UiText.dialogs.setPasswordPrompt,
    );
    if (response && response.getSelectedButton() === ui.Button.OK) {
      newPassword = response.getResponseText().trim();
      if (newPassword) {
        const confirmation = askText(
          UiText.dialogs.confirmPasswordTitle,
          UiText.dialogs.confirmPasswordPrompt,
        );
        if (
          !confirmation ||
          confirmation.getSelectedButton() !== ui.Button.OK ||
          confirmation.getResponseText().trim() !== newPassword
        ) {
          showInfo(
            UiText.dialogs.accessDeniedTitle,
            UiText.dialogs.passwordMismatch,
          );
          return false;
        }
      }
    }

    return executeInstallation_(installMode, newPassword);
  }

  function repairSystem() {
    const isDone = withSuperadmin("REPAIR", () =>
      Installation.performInstallation("REPAIR"),
    );
    if (isDone === true) triggerMenuRebuild();
    return isDone;
  }

  /**
   * Orquestador de reconfiguración y cambio de proveedor.
   * Soporta invocación directa (explicitProviderId), modal HTML interactivo o fallback CLI.
   *
   * @param {string|Object} [explicitProviderId] Opción o ID del proveedor opcional.
   * @return {boolean}
   */
  function reconfigureSystem(explicitProviderId) {
    // 1. Invocación con proveedor explícito (ej. desde el modal HTML interactivo o tests)
    if (explicitProviderId) {
      const isDone = withSuperadmin("RECONFIGURE", () =>
        Installation.performReconfiguration(explicitProviderId),
      );
      if (isDone === true) triggerMenuRebuild();
      return isDone;
    }

    // 2. Si HtmlService está disponible en el entorno interactivo de Google Apps Script, abrir modal visual
    if (
      typeof HtmlService !== "undefined" &&
      typeof HtmlService.createHtmlOutput === "function"
    ) {
      return showProviderModal();
    }

    // 3. Fallback retrocompatible (prompt)
    const isDone = withSuperadmin("RECONFIGURE", () =>
      Installation.performReconfiguration(),
    );
    // Reconstruimos el menú: al conectar el primer proveedor aparece "Sincronizar" y cambia la raíz.
    if (isDone === true) triggerMenuRebuild();
    return isDone;
  }

  function resetFormats() {
    if (!Core.isSystemInstalled()) {
      showInfo(
        UiText.dialogs.nothingToResetTitle,
        UiText.dialogs.nothingToResetMessage,
      );
      return false;
    }

    return withSuperadmin("RESET_FORMATS", () => {
      if (
        !confirm(
          UiText.dialogs.resetFormatsTitle,
          UiText.dialogs.resetFormatsPrompt,
        )
      )
        return false;

      Installation.resetFormats();
      showInfo(
        UiText.dialogs.resetFormatsDoneTitle,
        UiText.dialogs.resetFormatsDoneMessage,
      );
      return true;
    });
  }

  /** Recalcula y repinta el Dashboard con confirmación previa y aviso de resultado. */
  function refreshDashboard() {
    if (!getSafeUi()) return false;

    if (!Core.isSystemInstalled()) {
      showInfo(
        UiText.dialogs.nothingToResetTitle,
        UiText.dialogs.nothingToResetMessage,
      );
      return false;
    }

    if (
      !confirm(
        UiText.dialogs.refreshDashboardTitle,
        UiText.dialogs.refreshDashboardPrompt,
      )
    )
      return false;

    try {
      DashboardCore.refreshDashboard();
      showToast(
        UiText.toasts.dashboardRefreshed,
        UiText.toasts.dashboardTitle,
        Styles.ux.toastDurationSeconds,
      );
      return true;
    } catch (error) {
      showInfo("Error al actualizar el Dashboard", error.message);
      return false;
    }
  }

  function syncProvider() {
    if (!getSafeUi()) return false;

    if (!Core.isSystemInstalled()) {
      showInfo(
        UiText.dialogs.nothingToResetTitle,
        UiText.dialogs.nothingToResetMessage,
      );
      return false;
    }

    // Sin proveedor conectado (instalación limpia) no se debe intentar sincronizar
    // ni pedir credenciales del proveedor por defecto.
    if (!Core.hasActiveProvider()) {
      showInfo(
        UiText.dialogs.noProviderTitle,
        UiText.dialogs.noProviderMessage,
      );
      return false;
    }

    try {
      const provider = ProviderGateway.getProvider();

      // Guardián Legal: Consentimiento explícito de deslinde de responsabilidad antes de sincronizar vía API
      if (!ensureApiDisclaimerAccepted(provider)) {
        return false;
      }

      // Confirmación explícita antes de tocar los datos importados
      if (
        !confirm(
          UiText.dialogs.syncConfirmTitle,
          UiText.format(UiText.dialogs.syncConfirmPrompt, {
            provider: provider.label,
          }),
        )
      )
        return false;

      const credentials = ProviderGateway.getCredentials(provider);

      if (!credentials) return false;

      const prepared = SyncGateway.runSynchronizedSync(provider, credentials);

      if (
        typeof CashflowMatrix !== "undefined" &&
        typeof CashflowMatrix.build === "function"
      ) {
        CashflowMatrix.build(SpreadsheetApp.getActiveSpreadsheet());
      }
      if (
        typeof DashboardCore !== "undefined" &&
        typeof DashboardCore.refreshDashboard === "function"
      ) {
        DashboardCore.refreshDashboard();
      }
      if (
        typeof AppSheetBridge !== "undefined" &&
        typeof AppSheetBridge.refreshBridgeData === "function"
      ) {
        AppSheetBridge.refreshBridgeData(SpreadsheetApp.getActiveSpreadsheet());
      }

      showToast(
        UiText.format(UiText.toasts.syncComplete, {
          records: prepared.totalRecords,
          provider: provider.label,
        }),
        UiText.toasts.syncTitle,
        Styles.ux.toastDurationSeconds,
      );
      return prepared;
    } catch (error) {
      showInfo(describeErrorTitle_(error), error.message);
      return false;
    }
  }

  function resetData() {
    if (!Core.isSystemInstalled()) {
      showInfo(
        UiText.dialogs.nothingToResetTitle,
        UiText.dialogs.nothingToResetMessage,
      );
      return false;
    }
    return withSuperadmin("RESET_DATA", () => {
      const ui = getSafeUi();
      const answer = askText(
        UiText.dialogs.resetTitle,
        UiText.dialogs.resetPrompt,
      );
      if (
        !answer ||
        answer.getSelectedButton() !== ui.Button.OK ||
        answer.getResponseText().trim() !== "BORRAR DATOS"
      )
        return false;

      Core.clearManagedData();
      DashboardCore.refreshDashboard();
      showInfo(UiText.dialogs.resetDoneTitle, UiText.dialogs.resetDoneMessage);
      return true;
    });
  }

  function uninstallSystem() {
    if (!Core.isSystemInstalled() && !Core.isSystemCorrupted()) {
      showInfo(
        UiText.dialogs.alreadyUninstalledTitle,
        UiText.dialogs.alreadyUninstalledMessage,
      );
      return false;
    }
    return withSuperadmin("UNINSTALL", () => {
      const ui = getSafeUi();
      const answer = askText(
        UiText.dialogs.uninstallTitle,
        UiText.dialogs.uninstallPrompt,
      );
      if (
        !answer ||
        answer.getSelectedButton() !== ui.Button.OK ||
        answer.getResponseText().trim() !== "BORRAR TODO"
      )
        return false;

      Installation.uninstallSystem();
      triggerMenuRebuild();
      showInfo(
        UiText.dialogs.uninstallDoneTitle,
        UiText.dialogs.uninstallDoneMessage,
      );
      return true;
    });
  }

  /** Rellena por palabras clave el Tipo de Flujo de las filas en blanco de Gastos/Ingresos Recurrentes. */
  function classifyFlowTypes() {
    if (!Core.isSystemInstalled()) {
      showInfo(
        UiText.dialogs.nothingToResetTitle,
        UiText.dialogs.nothingToResetMessage,
      );
      return false;
    }

    if (
      !confirm(
        UiText.dialogs.classifyFlowTypesTitle,
        UiText.dialogs.classifyFlowTypesPrompt,
      )
    )
      return false;

    const result = CashflowMatrix.classifyFlowTypes(
      SpreadsheetApp.getActiveSpreadsheet(),
    );
    const details = result.gastos.details.concat(result.ingresos.details);

    if (details.length === 0) {
      showInfo(
        UiText.dialogs.classifyFlowTypesTitle,
        UiText.dialogs.classifyFlowTypesNothingToDo,
      );
      return true;
    }

    showInfo(
      UiText.dialogs.classifyFlowTypesTitle,
      UiText.format(UiText.dialogs.classifyFlowTypesDone, {
        count: details.length,
        details: details.join("\n"),
      }),
    );
    DashboardCore.refreshDashboard();
    return true;
  }

  /**
   * Asistente de migración 1-clic:
   * Importa automáticamente las tablas operativas manuales y configuraciones de una versión o copia previa.
   */
  function migrateDataFromPreviousSheet() {
    return withSuperadmin("REPAIR", () => {
      const ui = getSafeUi();
      if (!ui) return false;

      const response = askText(
        UiText.dialogs.migrateTitle,
        UiText.dialogs.migratePrompt,
      );
      if (!response || response.getSelectedButton() !== ui.Button.OK)
        return false;

      const input = response.getResponseText().trim();
      if (!input) return false;

      let sourceId = input;
      const urlMatch = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (urlMatch && urlMatch[1]) {
        sourceId = urlMatch[1];
      }

      let sourceSs = null;
      try {
        sourceSs = SpreadsheetApp.openById(sourceId);
      } catch (e) {
        showInfo(UiText.dialogs.migrateTitle, UiText.dialogs.migrateInvalidUrl);
        return false;
      }

      const targetSs = SpreadsheetApp.getActiveSpreadsheet();
      if (sourceSs.getId() === targetSs.getId()) {
        showInfo(
          UiText.dialogs.migrateTitle,
          "El documento seleccionado es este mismo Dashboard. No es necesario migrar.",
        );
        return false;
      }

      if (
        !confirm(
          UiText.dialogs.migrateConfirmTitle,
          UiText.dialogs.migrateConfirmPrompt,
        )
      ) {
        return false;
      }

      const targetSheets = [
        "Gastos Fijos",
        "Ingresos Recurrentes",
        "Bancos",
        "Equipo",
        "Ajustes de Saldo",
        "Inventario",
        "Ajustes",
      ];

      const report = [];

      targetSheets.forEach((sheetName) => {
        const sourceSheet = sourceSs.getSheetByName(sheetName);
        const targetSheet = targetSs.getSheetByName(sheetName);

        if (!sourceSheet || !targetSheet) return;

        const sourceLastRow = sourceSheet.getLastRow();
        const sourceLastCol = sourceSheet.getLastColumn();

        if (sourceLastRow >= 2 && sourceLastCol >= 1) {
          const numDataRows = sourceLastRow - 1;
          const sourceData = sourceSheet
            .getRange(2, 1, numDataRows, sourceLastCol)
            .getValues();

          const targetLastRow = targetSheet.getLastRow();
          if (targetLastRow >= 2) {
            targetSheet
              .getRange(2, 1, targetLastRow - 1, targetSheet.getLastColumn())
              .clearContent();
          }

          targetSheet
            .getRange(2, 1, numDataRows, sourceLastCol)
            .setValues(sourceData);
          report.push(`• ${sheetName}: ${numDataRows} fila(s)`);
        }
      });

      if (report.length === 0) {
        showInfo(
          UiText.dialogs.migrateTitle,
          "No se encontraron datos manuales para transferir en el documento seleccionado.",
        );
        return false;
      }

      if (
        typeof DashboardCore !== "undefined" &&
        DashboardCore.refreshDashboard
      ) {
        DashboardCore.refreshDashboard();
      }

      showInfo(
        UiText.dialogs.migrateSuccessTitle,
        UiText.format(UiText.dialogs.migrateSuccessMessage, {
          details: report.join("\n"),
        }),
      );

      return true;
    });
  }

  /**
   * Ejecuta una auditoría integral del sistema y muestra un informe detallado de salud.
   */
  function diagnoseSystem() {
    const ui = getSafeUi();
    if (!ui) return false;

    const health = Core.getSystemHealth();
    const isOk = health.installed && !health.corrupted;

    const activeCurrencySymbol =
      (typeof SettingsReader !== "undefined" &&
        SettingsReader.get("currency_symbol")) ||
      (typeof CONFIG !== "undefined" &&
        CONFIG.defaults &&
        CONFIG.defaults.currencySymbol) ||
      "€";

    const formatMoney = (val) => {
      if (typeof val !== "number")
        return String(val || `0 ${activeCurrencySymbol}`);
      const formattedNum =
        typeof UiText !== "undefined" &&
        typeof UiText.formatNumber === "function"
          ? UiText.formatNumber(Math.round(val))
          : Math.round(val).toLocaleString("es-ES");
      return `${formattedNum} ${activeCurrencySymbol}`;
    };

    const lines = [
      "==================================================",
      "          🔍 DIAGNÓSTICO DE SALUD DEL SISTEMA",
      "==================================================",
      `ESTADO GENERAL: ${isOk ? "✅ INSTALADO Y OPERATIVO" : health.corrupted ? "⚠️ DAÑADO / INCOMPLETO" : "❌ NO INSTALADO"}`,
      `• Versión del Sistema: v${health.version}`,
      `• Modo de Instalación: ${health.installModeLabel}`,
      "--------------------------------------------------",
      "",
      `📁 HOJAS DEL SISTEMA: ${health.sheets.present}/${health.sheets.total} presentes`,
    ];

    if (health.sheets.missing.length > 0) {
      lines.push(
        `⚠️ Faltan ${health.sheets.missing.length} hojas: ${health.sheets.missing.join(", ")}`,
      );
      lines.push(
        "👉 Acción recomendada: Ejecuta «Reparar hojas, fórmulas y rangos».",
      );
    } else {
      lines.push(
        "✅ Todas las hojas requeridas existen y están correctamente estructuradas.",
      );
    }

    lines.push("");
    lines.push("🧮 MOTOR FINANCIERO Y FÓRMULAS");
    const metricsLinked =
      health.engine.totalMetrics - health.engine.missingRanges.length;
    lines.push(
      `• Métricas del Motor: ${metricsLinked}/${health.engine.totalMetrics} rangos enlazados ${health.engine.missingRanges.length === 0 ? "✅" : "⚠️"}`,
    );

    if (health.engine.totalConfigRanges) {
      const cfgLinked =
        health.engine.totalConfigRanges -
        health.engine.missingConfigRanges.length;
      lines.push(
        `• Parámetros de Ajustes: ${cfgLinked}/${health.engine.totalConfigRanges} rangos CFG vinculados ${health.engine.missingConfigRanges.length === 0 ? "✅" : "⚠️"}`,
      );
    }
    lines.push(
      `• Protección de Cálculos: ${health.engine.isProtected ? "🔒 Activa (Protegida contra edición)" : "🔓 Desbloqueada"}`,
    );

    if (health.settings) {
      lines.push("");
      lines.push("🏢 AJUSTES DE EMPRESA Y FISCALIDAD");
      const s = health.settings;
      const compName = s.company_name || "[Sin configurar]";
      const compNif = s.company_cif || "[Sin configurar]";
      lines.push(`• Empresa: ${compName} (NIF: ${compNif})`);
      lines.push(
        `• Ejercicio Fiscal: Inicio en ${s.fiscal_month_start || "Enero"} · Tipo: ${s.company_type || "S.L."}`,
      );

      const ivaPct =
        s.tax_iva != null ? Math.round(s.tax_iva * 100) + "%" : "21%";
      const irpfPct =
        s.tax_irpf != null ? Math.round(s.tax_irpf * 100) + "%" : "15%";
      const isPct =
        s.tax_corporate != null
          ? Math.round(s.tax_corporate * 100) + "%"
          : "25%";
      lines.push(
        `• Fiscalidad: IVA ${ivaPct} (${s.tax_iva_regime || "General"}) · IRPF ${irpfPct} · IS ${isPct}`,
      );

      lines.push(
        `• Tesorería: Colchón ${formatMoney(s.min_cash)} · Intocable ${formatMoney(s.min_cash_protected)} · Nóminas día ${s.payroll_day || 28}`,
      );
      const defCols =
        (typeof CONFIG !== "undefined" &&
          CONFIG.defaults &&
          CONFIG.defaults.dashboardColumns) ||
        26;
      const defCurr =
        typeof CONFIG !== "undefined" && CONFIG.defaults
          ? `${CONFIG.defaults.currency} (${CONFIG.defaults.currencySymbol})`
          : "EUR (€)";
      lines.push(
        `• Dashboard: ${s.dashboard_columns || defCols} columnas · Moneda ${s.currency_symbol || defCurr}`,
      );
    }

    if (health.dataVolume) {
      lines.push("");
      lines.push("📊 VOLUMEN DE REGISTROS EN EL LIBRO");
      lines.push(`• Facturas de Venta: ${health.dataVolume.sales} registros`);
      lines.push(
        `• Facturas y Gastos de Compra: ${health.dataVolume.purchases} registros`,
      );
      lines.push(
        `• Gastos Fijos programados: ${health.dataVolume.fixed_expenses} conceptos`,
      );
      lines.push(
        `• Ingresos Recurrentes: ${health.dataVolume.recurring_income} conceptos`,
      );
      lines.push(
        `• Cuentas Bancarias operativas: ${health.dataVolume.banks} cuentas`,
      );
    }

    lines.push("");
    lines.push("🔌 PROVEEDOR Y ORIGEN DE DATOS");
    if (health.provider.id === "CLEAN" || !health.provider.id) {
      lines.push("• Modo actual: Modo Limpio (Plantilla Autónoma sin ERP)");
      lines.push(
        "• Flujo de trabajo: Carga manual y gestión financiera directa en Sheets.",
      );
      lines.push("• Conectores ERP: Disponibles para conectar desde el menú.");
    } else {
      lines.push(`• Conector Activo: ${health.provider.label}`);
      lines.push(
        `• Licencia: ${health.provider.isUnlocked ? "✅ Licencia Activa y Desbloqueada" : "🔒 Modo Demo / Bloqueado"}`,
      );
      if (health.provider.credentials) {
        lines.push(`• API Key: ${health.provider.credentials.maskedKey}`);
      }
      if (health.lastSync) {
        lines.push(
          `• Última Sincronización: ${health.lastSync.date} (${health.lastSync.user})`,
        );
      } else {
        lines.push(
          "• Última Sincronización: Sin sincronizaciones exitosas registradas.",
        );
      }
    }

    lines.push("");
    lines.push("💡 RECOMENDACIONES:");
    const recommendations = [];
    if (
      health.sheets.missing.length > 0 ||
      health.engine.missingRanges.length > 0
    ) {
      recommendations.push(
        "• Ejecuta «Reparar hojas, fórmulas y rangos» para restaurar la coherencia del libro.",
      );
    }
    if (
      health.settings &&
      (!health.settings.company_cif ||
        health.settings.company_cif === "B00000000")
    ) {
      recommendations.push(
        "• Introduce el NIF y Razón Social de tu empresa en la hoja «Ajustes».",
      );
    }
    if (health.dataVolume && health.dataVolume.banks === 0) {
      recommendations.push(
        "• Añade tus cuentas bancarias y saldos en la hoja «Bancos».",
      );
    }
    if (
      health.provider.id === "CLEAN" &&
      health.dataVolume &&
      health.dataVolume.sales === 0 &&
      health.dataVolume.purchases === 0
    ) {
      recommendations.push(
        "• Comienza registrando facturas en «Ventas» o conecta tu software de facturación desde «🚀 Conectores ERP».",
      );
    }
    if (recommendations.length === 0) {
      recommendations.push(
        "✨ Todo en orden. El sistema está calibrado y funcionando a pleno rendimiento.",
      );
    }
    lines.push(recommendations.join("\n"));

    showInfo(UiText.dialogs.diagnosticTitle, lines.join("\n"));
    return true;
  }

  /**
   * Permite al usuario consultar y actualizar su API Key directamente sin reinstalar.
   */
  function configureApiKey() {
    const ui = getSafeUi();
    if (!ui) return false;

    if (!Core.hasActiveProvider()) {
      showInfo(
        UiText.dialogs.noProviderTitle,
        UiText.dialogs.noProviderMessage,
      );
      return false;
    }

    const provider = ProviderGateway.getProvider();
    const credState = ProviderGateway.getActiveCredentialsState(provider);

    const promptText = UiText.format(UiText.dialogs.apiKeyConfigPrompt, {
      provider: provider.label,
      maskedKey: credState.maskedKey,
    });

    const response = askText(UiText.dialogs.apiKeyConfigTitle, promptText);
    if (!response || response.getSelectedButton() !== ui.Button.OK)
      return false;

    const newKey = response.getResponseText().trim();
    if (!newKey) {
      showToast(
        "Operación cancelada: no se modificó la API Key.",
        "Configuración",
        3,
      );
      return false;
    }

    try {
      const creds = {
        apiKey: newKey,
        baseUrl: credState.baseUrl || provider.defaultBaseUrl || "",
      };
      provider.testConnection(creds);
      ProviderGateway.persistCredentials(provider, creds);
      showInfo(
        UiText.dialogs.apiKeyConfigTitle,
        UiText.format(UiText.dialogs.apiKeyConfigSuccess, {
          provider: provider.label,
        }),
      );
      return true;
    } catch (err) {
      showInfo(
        "Error al validar API Key",
        `No se pudo conectar con ${provider.label}:\n\n${err.message}`,
      );
      return false;
    }
  }

  /**
   * Resuelve el proveedor objetivo para gestión o activación de licencias de forma agnóstica.
   * Prioriza el id explícito, luego el proveedor activo actual (excluyendo MOCK/CLEAN),
   * luego el primer proveedor instalado, y por último el proveedor por defecto.
   */
  function resolveLicensableProvider_(explicitProviderId) {
    if (typeof ProviderGateway !== "undefined") {
      if (
        explicitProviderId &&
        typeof ProviderGateway.hasProvider === "function" &&
        ProviderGateway.hasProvider(explicitProviderId)
      ) {
        return ProviderGateway.getProvider(explicitProviderId);
      }
      const active =
        typeof ProviderGateway.getActiveProvider === "function"
          ? ProviderGateway.getActiveProvider()
          : null;
      const mockId =
        typeof MockProvider !== "undefined" && MockProvider.id
          ? MockProvider.id
          : "MOCK_ERP";
      if (
        active &&
        active.id !== mockId &&
        active.id !== "MOCK" &&
        active.id !== "CLEAN"
      ) {
        return active;
      }
      const installed =
        typeof ProviderGateway.getInstalledProviders === "function"
          ? ProviderGateway.getInstalledProviders()
          : [];
      if (installed.length > 0) {
        return installed[0];
      }
      if (
        typeof ProviderGateway.hasProvider === "function" &&
        ProviderGateway.hasProvider("STEL_ORDER")
      ) {
        return ProviderGateway.getProvider("STEL_ORDER");
      }
    }
    return {
      id: "STEL_ORDER",
      label: "STEL Order",
      licenseProperty: "STEL_ORDER_LICENSE_KEY",
      unlockedFlagProperty: "STEL_ORDER_UNLOCKED",
    };
  }

  /**
   * Descarga, valida e inyecta dinámicamente un módulo conector ERP externo
   * consultando el Servidor de Licencias de SERVEIX vía HTTPS (UrlFetchApp),
   * o desbloquea inmediatamente si se introduce un atajo de test (STEL-0000-0000-0000).
   *
   * @param {string} [prefilledKey] Clave predefinida opcional.
   * @param {string} [targetProviderId] Identificador opcional del proveedor a activar.
   */
  function installExternalModule(prefilledKey, targetProviderId) {
    const ui = getSafeUi();
    if (!ui) return false;

    const targetProvider = resolveLicensableProvider_(targetProviderId);
    const targetModuleId = targetProvider ? targetProvider.id : "STEL_ORDER";
    let modLabel =
      targetProvider && targetProvider.label
        ? targetProvider.label
        : targetModuleId;

    let licenseKey = prefilledKey ? prefilledKey.trim().toUpperCase() : "";

    if (!licenseKey) {
      const keyResp = askText(
        UiText.dialogs.installModuleTitle ||
          "🔑 Activar Licencia de Conector ERP",
        UiText.dialogs.installModulePrompt ||
          "Para sincronizar tu software de gestión en tiempo real con este Dashboard, introduce tu clave de licencia comercial de SERVEIX (ej. SERVEIX-XXXX-XXXX, etc.):\n\n👉 Adquiere tu licencia en: https://www.serveix.me\n\n💡 Atajo de test: STEL-0000-0000-0000\n\nClave de licencia:",
      );
      if (!keyResp || keyResp.getSelectedButton() !== ui.Button.OK)
        return false;
      licenseKey = keyResp.getResponseText().trim().toUpperCase();
    }

    if (!licenseKey) {
      showInfo(
        UiText.dialogs.installModuleHelpTitle || "🔑 Adquirir Conectores ERP",
        UiText.dialogs.installModuleHelpMessage ||
          "Puedes adquirir la licencia comercial del conector para tu software de facturación por 10 € en https://www.serveix.me.\n\nUna vez recibida por correo electrónico, vuelve a este menú para activarla al instante.",
      );
      return false;
    }

    // Atajo rápido de test / desarrollo
    const isTestKey =
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.isTestLicenseKey &&
        ProviderGateway.isTestLicenseKey(licenseKey)) ||
      licenseKey === "STEL-0000-0000-0000";
    licenseKey === "STEL-0000-0000-0000" ||
      licenseKey === "TEST-0000-0000-0000";

    if (isTestKey) {
      const moduleId = targetModuleId;

      if (typeof ProviderGateway !== "undefined") {
        const fallbackCode =
          typeof DynamicModulesFallback !== "undefined" &&
          typeof DynamicModulesFallback.getModuleCode === "function"
            ? DynamicModulesFallback.getModuleCode(moduleId)
            : typeof getStelOrderAdapterCode_ === "function"
              ? getStelOrderAdapterCode_()
              : null;

        if (fallbackCode) {
          const adapter = ProviderGateway.registerDynamicModule(
            moduleId,
            fallbackCode,
          );
          if (adapter && adapter.label) modLabel = adapter.label;
        } else if (ProviderGateway.hasProvider(moduleId)) {
          const adapter = ProviderGateway.getProvider(moduleId);
          if (adapter && adapter.label) modLabel = adapter.label;
        }
        ProviderGateway.unlockProvider(moduleId, licenseKey);
      } else {
        const licenseProp =
          (targetProvider && targetProvider.licenseProperty) ||
          `${moduleId}_LICENSE_KEY`;
        const unlockedProp =
          (targetProvider && targetProvider.unlockedFlagProperty) ||
          `${moduleId}_UNLOCKED`;
        SystemProperties.set({
          [licenseProp]: licenseKey,
          [unlockedProp]: "true",
          [CONFIG.storageKeys.activeProvider]: moduleId,
        });
      }

      // Reconstruir el menú para que aparezca la opción de sincronización
      if (
        typeof MenuBuilder !== "undefined" &&
        MenuBuilder.triggerMenuRebuild
      ) {
        MenuBuilder.triggerMenuRebuild();
      }

      const configNow = confirm(
        UiText.dialogs.licenseTestSuccessTitle ||
          "🧪 ¡Licencia de Test Activada!",
        `🎉 ¡Clave de prueba válida detectada!\n\n` +
          `• Licencia: ${licenseKey} (Atajo de Pruebas / Desarrollo)\n` +
          `• Módulo: ${modLabel} (Conector Oficial SERVEIX)\n` +
          `• Estado: ✅ DESBLOQUEADO PARA PRUEBAS\n\n` +
          (UiText.dialogs.installModuleConfigureApiKeyPrompt ||
            "¿Deseas configurar tus credenciales (API Key) ahora para comenzar la sincronización?"),
      );

      if (configNow) {
        configureApiKey();
      } else {
        showInfo(
          UiText.dialogs.licenseTestSuccessTitle ||
            "🧪 Licencia de Test Activa",
          `El conector ${modLabel} ha quedado desbloqueado y disponible en el menú «🔁 Sincronizar».`,
        );
      }
      return true;
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const spreadsheetId = ss.getId();

    // Resolver URL del Servidor de Licencias
    let serverUrl = SystemProperties.get("SERVEIX_LICENSE_SERVER_URL");
    if (
      !serverUrl &&
      typeof CONFIG !== "undefined" &&
      CONFIG.developer &&
      CONFIG.developer.licenseServerUrl
    ) {
      serverUrl = CONFIG.developer.licenseServerUrl;
    }

    // Si aún no está configurada, permitir al usuario introducir la URL de la Web App
    if (!serverUrl || serverUrl.indexOf("http") !== 0) {
      const urlResp = askText(
        "🌐 Servidor de Licencias SERVEIX",
        "Introduce la URL de la Web App del Servidor de Licencias SERVEIX:\n\n(Revisa el email con tu compra o introduce la URL de tu servidor):",
      );
      if (urlResp && urlResp.getSelectedButton() === ui.Button.OK) {
        serverUrl = urlResp.getResponseText().trim();
        if (serverUrl) {
          SystemProperties.set({ SERVEIX_LICENSE_SERVER_URL: serverUrl });
        }
      }
    }

    if (!serverUrl || serverUrl.indexOf("http") !== 0) {
      showInfo(
        "Configuración incompleta",
        "No se especificó la dirección del servidor de entrega de módulos de SERVEIX.",
      );
      return false;
    }

    try {
      if (
        typeof SpreadsheetApp !== "undefined" &&
        SpreadsheetApp.getActiveSpreadsheet()
      ) {
        SpreadsheetApp.getActiveSpreadsheet().toast(
          UiText.dialogs.installModuleConnecting ||
            "Validando licencia con SERVEIX y descargando conector...",
          "🔌 SERVEIX Cloud",
          10,
        );
      }

      const requestUrl = `${serverUrl}?action=fetchModule&key=${encodeURIComponent(licenseKey)}&sheetId=${encodeURIComponent(spreadsheetId)}`;
      const response = UrlFetchApp.fetch(requestUrl, {
        muteHttpExceptions: true,
      });
      const statusCode = response.getResponseCode();
      const content = response.getContentText();

      let payload = null;
      try {
        payload = JSON.parse(content);
      } catch (e) {
        throw new Error(
          "Respuesta inválida del servidor (Código " +
            statusCode +
            "): " +
            content.slice(0, 150),
        );
      }

      if (!payload.success || !payload.code) {
        const errorMsg =
          payload.message ||
          "La licencia no es válida o ya se encuentra asociada a otro documento.";
        showInfo(
          "Error de Activación",
          UiText.format(UiText.dialogs.installModuleFailed, {
            error: errorMsg,
          }),
        );
        return false;
      }

      // Registrar dinámicamente el módulo e inyectar su código
      const moduleId = payload.moduleId || targetModuleId || "ERP_CONNECTOR";
      const adapter = ProviderGateway.registerDynamicModule(
        moduleId,
        payload.code,
      );
      const modLabel = adapter
        ? adapter.label
        : (targetProvider && targetProvider.label) || "Conector ERP";

      // Desbloquear licencia para este proveedor
      ProviderGateway.unlockProvider(moduleId, licenseKey);

      // Reconstruir el menú para que aparezca la opción de sincronización
      if (
        typeof MenuBuilder !== "undefined" &&
        MenuBuilder.triggerMenuRebuild
      ) {
        MenuBuilder.triggerMenuRebuild();
      }

      // Notificar al usuario y ofrecer configurar la API Key si el sistema ya estaba instalado
      if (
        typeof Core !== "undefined" &&
        Core.isSystemInstalled &&
        Core.isSystemInstalled()
      ) {
        const configNow = confirm(
          UiText.dialogs.installModuleTitle || `💎 ${modLabel} Activado`,
          `🎉 ¡Módulo ${modLabel} descargado e instalado con éxito en este Dashboard!\n\n` +
            (UiText.dialogs.installModuleConfigureApiKeyPrompt ||
              "¿Deseas configurar tus credenciales ahora para comenzar la sincronización?"),
        );

        if (configNow) {
          configureApiKey();
        }
      } else {
        showInfo(
          UiText.dialogs.installModuleTitle || `💎 ${modLabel} Activado`,
          `🎉 ¡Módulo ${modLabel} descargado e instalado con éxito en este Dashboard!\n\nEl sistema continuará ahora con la configuración de tu cuenta.`,
        );
      }

      return true;
    } catch (err) {
      showInfo(
        "Error de Descarga",
        `Ocurrió un error al conectar con el servidor de SERVEIX:\n\n${err.message}\n\nComprueba tu conexión o contacta a info@serveix.me`,
      );
      return false;
    }
  }

  /**
   * Guardián Legal: Exige aceptación formal y explícita del deslinde de responsabilidad
   * antes de realizar la primera sincronización API con un conector externo.
   * @param {Object} provider
   * @return {boolean} true si se puede proceder, false si el usuario canceló
   */
  function ensureApiDisclaimerAccepted(provider) {
    const mockId =
      (typeof MockProvider !== "undefined" && MockProvider.id) ||
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.DEFAULT_PROVIDER_ID) ||
      "MOCK_ERP";
    if (
      !provider ||
      provider.id === "MOCK" ||
      provider.id === "CLEAN" ||
      provider.id === mockId
    ) {
      return true;
    }

    const ad =
      (typeof AdBillboard !== "undefined" && AdBillboard.getAd(provider.id)) ||
      null;
    const disclaimer = (ad && ad.legalDisclaimer) || provider.legalDisclaimer;
    if (!disclaimer) return true;

    // Verificar si ya fue aceptado previamente
    if (
      typeof AdBillboard !== "undefined" &&
      AdBillboard.isDisclaimerAccepted(provider.id)
    ) {
      return true;
    }

    const ui = getSafeUi();
    if (!ui) return true;

    const clauses =
      disclaimer.clauses && disclaimer.clauses.length > 0
        ? disclaimer.clauses.join("\n\n")
        : disclaimer.summary;

    const promptMessage =
      `${clauses}\n\n──────────────────────────────────────\n` +
      (typeof UiText !== "undefined" &&
      UiText.dialogs &&
      UiText.dialogs.legalDisclaimerAcceptPrompt
        ? UiText.dialogs.legalDisclaimerAcceptPrompt
        : "¿Aceptas estos términos legales y de deslinde de responsabilidad para continuar con la conexión API?");

    const response = ui.alert(
      disclaimer.title || "🛑 AVISO LEGAL Y CONDICIONES DE CONEXIÓN API",
      promptMessage,
      ui.ButtonSet.YES_NO,
    );

    if (response !== ui.Button.YES) {
      const toastMsg =
        typeof UiText !== "undefined" &&
        UiText.toasts &&
        UiText.toasts.legalDisclaimerCancelled
          ? UiText.toasts.legalDisclaimerCancelled
          : "Sincronización cancelada. Debes aceptar las condiciones legales para conectar mediante API.";
      const toastTitle =
        typeof UiText !== "undefined" &&
        UiText.toasts &&
        UiText.toasts.legalDisclaimerCancelledTitle
          ? UiText.toasts.legalDisclaimerCancelledTitle
          : "Aviso Legal";
      showToast(toastMsg, toastTitle, 5);
      return false;
    }

    if (typeof AdBillboard !== "undefined") {
      AdBillboard.recordDisclaimerAcceptance(provider.id);
    } else if (typeof SystemProperties !== "undefined") {
      SystemProperties.set("DISCLAIMER_ACCEPTED_" + provider.id, "true");
    }

    return true;
  }

  /**
   * Abre la ventana modal interactiva de la Valla Publicitaria / Catálogo de Conectores ERP.
   */
  function showMarketplace() {
    const ui = getSafeUi();
    if (!ui) return false;

    if (typeof AdBillboard === "undefined") {
      showInfo(
        "Catálogo de Conectores",
        "Consulta los módulos disponibles en https://www.serveix.me.",
      );
      return false;
    }

    // Intentar refrescar ofertas y precios remotos desde el servidor de SERVEIX
    if (typeof AdBillboard.syncRemoteAds === "function") {
      AdBillboard.syncRemoteAds();
    }

    const htmlOutput = HtmlService.createHtmlOutput(
      AdBillboard.buildMarketplaceHtml(),
    )
      .setWidth(580)
      .setHeight(620)
      .setTitle("🚀 Conectores ERP y Opciones de Conexión · SERVEIX");

    ui.showModalDialog(htmlOutput, "🚀 Conectores ERP y Opciones de Conexión");
    return true;
  }

  /**
   * Acción para continuar en modo manual sin proveedor externo.
   * Si el sistema tenía un proveedor activo, reconfigura hacia el modo limpio.
   * Si ya estaba en modo limpio, notifica al usuario con un toast informativo.
   */
  function continueManual() {
    const hasActive =
      typeof Core !== "undefined" &&
      Core.hasActiveProvider &&
      Core.hasActiveProvider();
    if (hasActive) {
      return reconfigureSystem("CLEAN");
    }
    const toastMsg =
      (typeof UiText !== "undefined" &&
        UiText.toasts &&
        UiText.toasts.manualModeActive) ||
      "Modo manual activo: introduce tus ventas, gastos y finanzas directamente en las pestañas del libro.";
    const toastTitle =
      (typeof UiText !== "undefined" &&
        UiText.toasts &&
        UiText.toasts.manualModeTitle) ||
      "Modo Manual";
    showToast(toastMsg, toastTitle, 5);
    return true;
  }

  /**
   * Conecta de forma inmediata el adaptador de pruebas/simulación (MOCK_ERP).
   */
  function connectTestProvider() {
    const mockId =
      (typeof MockProvider !== "undefined" && MockProvider.id) ||
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.DEFAULT_PROVIDER_ID) ||
      "MOCK_ERP";

    const activeProv =
      typeof Core !== "undefined" && Core.getActiveProvider
        ? Core.getActiveProvider()
        : null;
    if (activeProv && (activeProv.id === mockId || activeProv.id === "MOCK")) {
      const toastMsg =
        (typeof UiText !== "undefined" &&
          UiText.toasts &&
          UiText.toasts.testProviderAlreadyActive) ||
        "El ERP de pruebas ya está activo. Pulsa «Sincronizar datos» en el menú.";
      const toastTitle =
        (typeof UiText !== "undefined" &&
          UiText.toasts &&
          UiText.toasts.testProviderTitle) ||
        "ERP de Pruebas";
      showToast(toastMsg, toastTitle, 5);
      return true;
    }

    const result = reconfigureSystem(mockId);
    if (result) {
      const toastMsg =
        (typeof UiText !== "undefined" &&
          UiText.toasts &&
          UiText.toasts.testProviderConnected) ||
        "Conectado al ERP de pruebas. Ya puedes sincronizar transacciones simuladas.";
      const toastTitle =
        (typeof UiText !== "undefined" &&
          UiText.toasts &&
          UiText.toasts.testProviderTitle) ||
        "ERP de Pruebas";
      showToast(toastMsg, toastTitle, 5);
    }
    return result;
  }

  function activateLicense() {
    return installExternalModule();
  }

  function activateTestLicense() {
    return installExternalModule("STEL-0000-0000-0000");
    return installExternalModule("TEST-0000-0000-0000");
  }

  function manageLicense(providerId) {
    const provider = resolveLicensableProvider_(providerId);
    const moduleId = provider ? provider.id : "STEL_ORDER";
    const licenseProp =
      (provider && provider.licenseProperty) || `${moduleId}_LICENSE_KEY`;
    const unlockedProp =
      (provider && provider.unlockedFlagProperty) || `${moduleId}_UNLOCKED`;

    const currentKey =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get(licenseProp)
        : "";
    const isUnlocked =
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.isProviderUnlocked === "function"
        ? ProviderGateway.isProviderUnlocked(moduleId)
        : typeof SystemProperties !== "undefined" &&
          SystemProperties.get(unlockedProp) === "true";

    if (isUnlocked && currentKey) {
      const isTest =
        (typeof ProviderGateway !== "undefined" &&
          typeof ProviderGateway.isTestLicenseKey === "function" &&
          ProviderGateway.isTestLicenseKey(currentKey)) ||
        currentKey === "STEL-0000-0000-0000";
      currentKey === "STEL-0000-0000-0000" ||
        currentKey === "TEST-0000-0000-0000";
      const statusTemplate = isTest
        ? UiText.dialogs.licenseStatusTestActiveMessage ||
          "Estado: ✅ ACTIVA (MODO TEST / DESARROLLO)\nClave: {key}\nDesarrollador: SERVEIX\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de test por una clave comercial definitiva, escríbela a continuación:"
        : UiText.dialogs.licenseStatusActiveMessage ||
          "Estado: ✅ ACTIVADA DE POR VIDA\nClave: {key}\nDesarrollador: SERVEIX\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de licencia por otra, escríbela a continuación:";

      const message = UiText.format(statusTemplate, {
        key: currentKey,
        provider: (provider && provider.label) || moduleId,
      });

      const ui = getSafeUi();
      if (!ui) return false;

      const changeResp = askText(
        UiText.dialogs.licenseStatusTitle || "🔑 Estado de Licencia de Módulo",
        message,
      );

      if (!changeResp || changeResp.getSelectedButton() !== ui.Button.OK)
        return true;
      const newKey = changeResp.getResponseText().trim().toUpperCase();
      if (!newKey || newKey === currentKey) {
        showInfo(
          UiText.dialogs.licenseUnchangedTitle || "Licencia sin cambios",
          UiText.dialogs.licenseUnchangedMessage ||
            "Se conserva tu licencia activa actual.",
        );
        return true;
      }
      return installExternalModule(newKey, moduleId);
    }

    return installExternalModule(undefined, moduleId);
  }

  /**
   * Determina si una clave de parámetro en la hoja Ajustes corresponde
   * a la visibilidad o configuración visual de un widget.
   * @param {string} paramKey - Identificador del parámetro en la columna A.
   * @return {boolean}
   */
  function isWidgetVisibilityKey(paramKey) {
    if (!paramKey || typeof paramKey !== "string") return false;
    const cleanKey = paramKey.trim().toLowerCase();

    // 1. Catálogo formal en SystemDefinitions si está disponible
    if (
      typeof SystemDefinitions !== "undefined" &&
      typeof SystemDefinitions.isWidget === "function" &&
      SystemDefinitions.isWidget(cleanKey)
    ) {
      return true;
    }

    // 2. Prefijos estándar del catálogo de widgets del Dashboard
    const widgetPrefixes = [
      "widget_",
      "mostrar_",
      "kpi_",
      "visibilidad_",
      "grafico_",
    ];
    return widgetPrefixes.some((prefix) => cleanKey.startsWith(prefix));
  }

  /**
   * Procesa el evento de edición en la hoja Ajustes filtrando exclusivamente
   * cambios reales en la visibilidad de los widgets.
   * @param {Object} e - Objeto de evento de Google Apps Script.
   * @return {boolean} True si se emitió la notificación; false en caso contrario.
   */
  function handleSettingsEdit(e) {
    if (!e || !e.range) return false;
    const sheet = e.range.getSheet();
    const configSheetName =
      (typeof SystemCatalog !== "undefined" &&
        typeof SystemCatalog.getSheetName === "function" &&
        SystemCatalog.getSheetName("config")) ||
      "Ajustes";

    if (sheet.getName() !== configSheetName) return false;

    // Columna B (valores de configuración)
    if (e.range.getColumn() !== 2) return false;

    // Obtener la clave del parámetro ubicada en la columna A de la misma fila
    const row = e.range.getRow();
    const paramKey = String(sheet.getRange(row, 1).getValue() || "").trim();

    if (!isWidgetVisibilityKey(paramKey)) {
      return false; // No es un widget; ignorar silenciosamente
    }

    const message =
      (typeof UiText !== "undefined" &&
        UiText.toasts &&
        UiText.toasts.settingsVisibilityChanged) ||
      "Visibilidad actualizada. Pulsa «📈 Actualizar Dashboard» en el menú para aplicar los cambios visuales.";
    const title =
      (typeof UiText !== "undefined" &&
        UiText.toasts &&
        UiText.toasts.settingsVisibilityChangedTitle) ||
      "Ajustes";

    showToast(message, title, 5);
    return true;
  }

  // Revelamos la API pública de UiActions
  return Object.freeze({
    installSystem,
    installWithStelOrder,
    repairSystem,
    reconfigureSystem,
    resetFormats,
    refreshDashboard,
    syncProvider,
    resetData,
    uninstallSystem,
    classifyFlowTypes,
    migrateData: migrateDataFromPreviousSheet,
    diagnoseSystem,
    configureApiKey,
    manageLicense,
    installExternalModule,
    showMarketplace,
    showInstallModal,
    showProviderModal,
    buildInstallModalHtml: buildInstallModalHtml_,
    buildProviderModalHtml: buildProviderModalHtml_,
    continueManual,
    connectTestProvider,
    confirm,
    showInfo,
    showToast,
    selectProvider,
    selectInstallMode,
    activateLicense,
    activateTestLicense,
    ensureApiDisclaimerAccepted,
    isWidgetVisibilityKey,
    handleSettingsEdit,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.UiActions = UiActions;
}

// ============================================================================
// PUENTES GLOBALES (Requeridos por Google Apps Script)
// ============================================================================
// Google Sheets requiere que las funciones enlazadas a menús y triggers nativos
// vivan en el ámbito global. Estas funciones actúan como simples delegados.

/** Trigger nativo de inicialización de Google Sheets. */
function onOpen(e) {
  if (typeof MenuBuilder !== "undefined" && MenuBuilder.build)
    MenuBuilder.build();
  else if (typeof createMenu === "function") createMenu();
}

// Delegados de Menú
function uiInstallSystem() {
  return UiActions.installSystem();
}
function uiRepairSystem() {
  return UiActions.repairSystem();
}
function uiReconfigureSystem() {
  return UiActions.reconfigureSystem();
}
function uiResetFormats() {
  return UiActions.resetFormats();
}
function uiRefreshDashboard() {
  return UiActions.refreshDashboard();
}
function uiSyncProvider() {
  return UiActions.syncProvider();
}
function uiResetData() {
  return UiActions.resetData();
}
function uiUninstallSystem() {
  return UiActions.uninstallSystem();
}
function uiClassifyFlowTypes() {
  return UiActions.classifyFlowTypes();
}
function uiActivateLicense() {
  return UiActions.activateLicense();
}
function uiActivateTestLicense() {
  return UiActions.activateTestLicense();
}
function activarLicenciaTest() {
  return UiActions.activateTestLicense();
}
function uiManageLicense() {
  return UiActions.manageLicense();
}
function uiDiagnoseSystem() {
  return UiActions.diagnoseSystem();
}
function uiConfigureApiKey() {
  return UiActions.configureApiKey();
}
function uiMigrateData() {
  return UiActions.migrateData();
}
function uiInstallExternalModule() {
  return UiActions.installExternalModule();
}
function uiShowMarketplace() {
  return UiActions.showMarketplace();
}
function uiShowInstallModal() {
  return UiActions.showInstallModal();
}
function uiShowProviderModal() {
  return UiActions.showProviderModal();
}
function uiExecuteInstallation(mode, password) {
  return UiActions.installSystem(mode, password);
}
function uiInstallWithStelOrder(licenseKey, masterPassword) {
  return UiActions.installWithStelOrder(licenseKey, masterPassword);
}
function uiExecuteReconfigure(providerId) {
  return UiActions.reconfigureSystem(providerId);
}
function uiContinueManual() {
  return UiActions.continueManual();
}
function uiConnectTestProvider() {
  return UiActions.connectTestProvider();
}

// Delegados para uso cruzado en 53_Installation.js (Compatibilidad)
function uiConfirm(title, prompt) {
  return UiActions.confirm(title, prompt);
}
function uiShowInfo(title, message) {
  return UiActions.showInfo(title, message);
}
function uiSelectProvider() {
  return UiActions.selectProvider();
}
function uiSelectInstallMode() {
  return UiActions.selectInstallMode();
}

/**
 * Trigger nativo de Google Apps Script.
 * Escucha cambios en la hoja Ajustes para sugerir al usuario que actualice el Dashboard
 * ÚNICAMENTE al cambiar la visibilidad de los widgets.
 */
function onEdit(e) {
  if (
    typeof UiActions !== "undefined" &&
    typeof UiActions.handleSettingsEdit === "function"
  ) {
    UiActions.handleSettingsEdit(e);
  }
}
