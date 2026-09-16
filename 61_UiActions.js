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
    return titlesByCode[error && error.code] || "Error de sincronización";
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

    // Si no se configuró contraseña maestra, solicitamos confirmación simple en lugar de bloquear
    if (!expectedPassword) {
      const isConfirmed = confirm(
        UiText.dialogs.authorizationTitle,
        UiText.format(UiText.dialogs.authorizationPrompt, {
          action: policy.label,
        }),
      );
      return isConfirmed ? callback() : false;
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

  function installSystem() {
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

    if (newPassword) {
      SystemProperties.set({
        [Security.settings.superadminPasswordProperty]: newPassword,
      });
    }

    try {
      const isDone = Installation.performInstallation("INSTALL", installMode);
      if (!isDone) {
        SystemProperties.remove([Security.settings.superadminPasswordProperty]);
        return false;
      }
      triggerMenuRebuild();
      return true;
    } catch (error) {
      SystemProperties.remove([Security.settings.superadminPasswordProperty]);
      throw error;
    }
  }

  function repairSystem() {
    const isDone = withSuperadmin("REPAIR", () =>
      Installation.performInstallation("REPAIR"),
    );
    if (isDone === true) triggerMenuRebuild();
    return isDone;
  }

  function reconfigureSystem() {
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
   * Descarga, valida e inyecta dinámicamente un módulo conector ERP externo
   * consultando el Servidor de Licencias de SERVEIX vía HTTPS (UrlFetchApp),
   * o desbloquea inmediatamente si se introduce un atajo de test (STEL-0000-0000-0000).
   *
   * @param {string} [prefilledKey] Clave predefinida opcional.
   */
  function installExternalModule(prefilledKey) {
    const ui = getSafeUi();
    if (!ui) return false;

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

    // Atajo rápido de test / desarrollo para STEL Order
    const isTestKey =
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.isTestLicenseKey &&
        ProviderGateway.isTestLicenseKey(licenseKey)) ||
      licenseKey === "STEL-0000-0000-0000";

    if (isTestKey) {
      const moduleId = "STEL_ORDER";
      let modLabel = "STEL Order";

      if (typeof ProviderGateway !== "undefined") {
        const fallbackCode =
          typeof DynamicModulesFallback !== "undefined"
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
        const propSet =
          typeof SystemProperties !== "undefined"
            ? SystemProperties.set
            : setSysProperties;
        propSet({
          STEL_ORDER_LICENSE_KEY: licenseKey,
          STEL_ORDER_UNLOCKED: "true",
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
    const propGet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get
        : getSysProperty;
    let serverUrl = propGet("SERVEIX_LICENSE_SERVER_URL");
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
          const propSet =
            typeof SystemProperties !== "undefined"
              ? SystemProperties.set
              : setSysProperties;
          propSet({ SERVEIX_LICENSE_SERVER_URL: serverUrl });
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
      const moduleId = payload.moduleId || "ERP_CONNECTOR";
      const adapter = ProviderGateway.registerDynamicModule(
        moduleId,
        payload.code,
      );
      const modLabel = adapter ? adapter.label : "Conector ERP";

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

    const promptMessage = `${clauses}\n\n──────────────────────────────────────\n¿Aceptas estos términos legales y de deslinde de responsabilidad para continuar con la conexión API?`;

    const response = ui.alert(
      disclaimer.title || "🛑 AVISO LEGAL Y CONDICIONES DE CONEXIÓN API",
      promptMessage,
      ui.ButtonSet.YES_NO,
    );

    if (response !== ui.Button.YES) {
      showToast(
        "Sincronización cancelada. Debes aceptar las condiciones legales para conectar mediante API.",
        "Aviso Legal",
        5,
      );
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
      .setWidth(560)
      .setHeight(540)
      .setTitle("🚀 Conectores ERP y Extensiones · SERVEIX");

    ui.showModalDialog(htmlOutput, "🚀 Conectores ERP y Extensiones");
    return true;
  }

  function activateLicense() {
    return installExternalModule();
  }

  function activateTestLicense() {
    return installExternalModule("STEL-0000-0000-0000");
  }

  function manageLicense() {
    const propGet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get
        : getSysProperty;
    const currentKey = propGet("STEL_ORDER_LICENSE_KEY");
    const isUnlocked =
      typeof ProviderGateway !== "undefined" &&
      ProviderGateway.isProviderUnlocked
        ? ProviderGateway.isProviderUnlocked("STEL_ORDER")
        : propGet("STEL_ORDER_UNLOCKED") === "true";

    if (isUnlocked && currentKey) {
      const isTest =
        (typeof ProviderGateway !== "undefined" &&
          ProviderGateway.isTestLicenseKey &&
          ProviderGateway.isTestLicenseKey(currentKey)) ||
        currentKey === "STEL-0000-0000-0000";
      const statusTemplate = isTest
        ? UiText.dialogs.licenseStatusTestActiveMessage ||
          "Estado: ✅ ACTIVA (MODO TEST / DESARROLLO)\nClave: {key}\nDesarrollador: SERVEIX\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de test por una clave comercial definitiva, escríbela a continuación:"
        : UiText.dialogs.licenseStatusActiveMessage ||
          "Estado: ✅ ACTIVADA DE POR VIDA\nClave: {key}\nDesarrollador: SERVEIX\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de licencia por otra, escríbela a continuación:";

      const message = UiText.format(statusTemplate, { key: currentKey });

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
          "Licencia sin cambios",
          "Se conserva tu licencia activa actual.",
        );
        return true;
      }
      return installExternalModule(newKey);
    }

    return installExternalModule();
  }

  // Revelamos la API pública de UiActions
  return Object.freeze({
    installSystem,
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
    confirm,
    showInfo,
    selectProvider,
    selectInstallMode,
    activateLicense,
    activateTestLicense,
    ensureApiDisclaimerAccepted,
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
 * al cambiar la visibilidad de los widgets.
 */
function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (
    typeof CONFIG !== "undefined" &&
    sheet.getName() === CONFIG.sheets.config
  ) {
    // Si la celda editada pertenece a la columna B (valores)
    if (e.range.getColumn() === 2) {
      if (
        typeof UiActions !== "undefined" &&
        typeof UiActions.showToast === "function"
      ) {
        UiActions.showToast(
          "Visibilidad actualizada. Pulsa «📈 Actualizar Dashboard» en el menú para aplicar los cambios visuales.",
          "Ajustes",
          5,
        );
      }
    }
  }
}
