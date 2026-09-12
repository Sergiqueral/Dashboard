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
      [ErrorCodes.ROLLBACK_FAILED]: "Error crítico: revisa los datos manualmente"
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
    if (!policy) throw new Error(`Acción no declarada en las políticas: ${actionKey}`);

    const ui = getSafeUi();
    if (!ui) {
      console.warn(`[SEGURIDAD] Intento bloqueado: automatización intentó ejecutar la acción protegida ${actionKey}.`);
      return false;
    }

    const expectedPassword = SystemProperties.get(Security.settings.superadminPasswordProperty);

    // Si no se configuró contraseña maestra, solicitamos confirmación simple en lugar de bloquear
    if (!expectedPassword) {
      const isConfirmed = confirm(
        UiText.dialogs.authorizationTitle,
        UiText.format(UiText.dialogs.authorizationPrompt, { action: policy.label })
      );
      return isConfirmed ? callback() : false;
    }

    const response = askText(
      UiText.dialogs.authorizationTitle,
      UiText.format(UiText.dialogs.authorizationPrompt, { action: policy.label })
    );

    if (!response || response.getSelectedButton() !== ui.Button.OK) return false;

    if (response.getResponseText() !== expectedPassword) {
      showInfo(UiText.dialogs.accessDeniedTitle, UiText.dialogs.accessDeniedMessage);
      return false;
    }

    return callback();
  }

  // ==========================================================================
  // ORQUESTACIÓN DE ACCIONES DE MENÚ
  // ==========================================================================

  /**
   * Comprueba si el módulo STEL Order está desbloqueado. Si no lo está,
   * muestra el diálogo comercial de Serveix (10€ de por vida) y permite introducir la clave.
   */
  function ensureStelOrderLicense_() {
    if (ProviderGateway.isProviderUnlocked("STEL_ORDER")) return true;

    const ui = getSafeUi();
    if (!ui) return false;

    const response = askText(
      UiText.dialogs.licenseTitle,
      UiText.dialogs.licenseRequiredPrompt
    );

    if (!response || response.getSelectedButton() !== ui.Button.OK) return false;

    const key = response.getResponseText().trim();
    if (key) {
      if (typeof LicenseClient !== "undefined" && typeof LicenseClient.activate === "function") {
        const result = LicenseClient.activate(key);
        if (result.success) {
          triggerMenuRebuild();
          showInfo(UiText.dialogs.licenseSuccessTitle, result.message || UiText.dialogs.licenseSuccessMessage);
          return true;
        } else {
          showInfo(UiText.dialogs.licenseInvalidTitle, result.message || UiText.dialogs.licenseInvalidMessage);
          return false;
        }
      } else if (ProviderGateway.unlockProvider("STEL_ORDER", key)) {
        triggerMenuRebuild();
        showInfo(UiText.dialogs.licenseSuccessTitle, UiText.dialogs.licenseSuccessMessage);
        return true;
      }
    }

    showInfo(UiText.dialogs.licenseInvalidTitle, UiText.dialogs.licenseInvalidMessage);
    return false;
  }

  /** Muestra los proveedores disponibles y pide al usuario que elija uno. */
  function selectProvider() {
    const providers = ProviderGateway.getProviders();
    if (providers.length === 1) return providers[0].id; // Autoselección si solo hay uno

    const ui = getSafeUi();
    if (!ui) return null;

    const menuText = providers.map((provider, index) => `${index + 1}. ${provider.label}`).join("\n");
    const response = askText("Proveedor de Datos", `Selecciona el proveedor de datos introduciendo su número:\n\n${menuText}`);
    if (!response || response.getSelectedButton() !== ui.Button.OK) return null;

    const selectedProvider = providers[parseInt(response.getResponseText().trim(), 10) - 1];
    if (!selectedProvider) {
      showInfo("Selección inválida", "El número introducido no corresponde a ningún proveedor.");
      return null;
    }

    if (selectedProvider.id === "STEL_ORDER" && !ensureStelOrderLicense_()) {
      return null;
    }

    return selectedProvider.id;
  }

  /** Genera los modos disponibles desde el registro de proveedores y pide uno al usuario. */
  function selectInstallMode() {
    const ui = getSafeUi();
    if (!ui) return null;

    const modes = [{
      mode: "CLEAN",
      label: "Instalación limpia",
      description: "Sin datos ni proveedor. Lo configurarás tú más adelante."
    }].concat(ProviderGateway.getInstallationOptions());
    const menuText = modes
      .map((option, index) => `${index + 1}. ${option.label}: ${option.description}`)
      .join("\n\n");

    const response = askText(
      UiText.dialogs.installModeTitle,
      `${UiText.dialogs.installModePrompt}\n\n${menuText}`
    );
    if (!response || response.getSelectedButton() !== ui.Button.OK) return null;

    const selectedOption = modes.find((option, index) =>
      response.getResponseText().trim() === String(index + 1)
    );
    const chosenMode = selectedOption && selectedOption.mode;

    if (!chosenMode) {
      showInfo("Selección inválida", UiText.dialogs.installModeInvalid);
      return null;
    }

    if (chosenMode === "PROVIDER:STEL_ORDER" && !ensureStelOrderLicense_()) {
      return null;
    }

    return chosenMode;
  }

  /** Permite al usuario activar manualmente su licencia del módulo STEL Order. */
  function activateLicense() {
    const ui = getSafeUi();
    if (!ui) return false;

    if (ProviderGateway.isProviderUnlocked("STEL_ORDER")) {
      showInfo("Módulo Activo", "Tu licencia de STEL Order ya está activada de por vida con derecho a actualizaciones.");
      return true;
    }

    return ensureStelOrderLicense_();
  }

  function installSystem() {
    if (Core.isSystemInstalled()) {
      triggerMenuRebuild();
      showInfo(UiText.dialogs.alreadyInstalledTitle, UiText.dialogs.alreadyInstalledMessage);
      return false;
    }

    const ui = getSafeUi();
    if (!ui) return false;

    const installMode = selectInstallMode();
    if (!installMode) return false;

    let newPassword = "";
    const response = askText(UiText.dialogs.setPasswordTitle, UiText.dialogs.setPasswordPrompt);
    if (response && response.getSelectedButton() === ui.Button.OK) {
      newPassword = response.getResponseText().trim();
      if (newPassword) {
        const confirmation = askText(UiText.dialogs.confirmPasswordTitle, UiText.dialogs.confirmPasswordPrompt);
        if (!confirmation || confirmation.getSelectedButton() !== ui.Button.OK || confirmation.getResponseText().trim() !== newPassword) {
          showInfo(UiText.dialogs.accessDeniedTitle, UiText.dialogs.passwordMismatch);
          return false;
        }
      }
    }

    if (newPassword) {
      SystemProperties.set({ [Security.settings.superadminPasswordProperty]: newPassword });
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
    const isDone = withSuperadmin("REPAIR", () => Installation.performInstallation("REPAIR"));
    if (isDone === true) triggerMenuRebuild();
    return isDone;
  }

  function reconfigureSystem() {
    const isDone = withSuperadmin("RECONFIGURE", () => Installation.performReconfiguration());
    // Reconstruimos el menú: al conectar el primer proveedor aparece "Sincronizar" y cambia la raíz.
    if (isDone === true) triggerMenuRebuild();
    return isDone;
  }

  function resetFormats() {
    if (!Core.isSystemInstalled()) {
      showInfo(UiText.dialogs.nothingToResetTitle, UiText.dialogs.nothingToResetMessage);
      return false;
    }

    return withSuperadmin("RESET_FORMATS", () => {
      if (!confirm(UiText.dialogs.resetFormatsTitle, UiText.dialogs.resetFormatsPrompt)) return false;

      Installation.resetFormats();
      showInfo(UiText.dialogs.resetFormatsDoneTitle, UiText.dialogs.resetFormatsDoneMessage);
      return true;
    });
  }

  /** Recalcula y repinta el Dashboard con confirmación previa y aviso de resultado. */
  function refreshDashboard() {
    if (!getSafeUi()) return false;

    if (!Core.isSystemInstalled()) {
      showInfo(UiText.dialogs.nothingToResetTitle, UiText.dialogs.nothingToResetMessage);
      return false;
    }

    if (!confirm(UiText.dialogs.refreshDashboardTitle, UiText.dialogs.refreshDashboardPrompt)) return false;

    try {
      DashboardCore.refreshDashboard();
      showToast(UiText.toasts.dashboardRefreshed, UiText.toasts.dashboardTitle, Styles.ux.toastDurationSeconds);
      return true;
    } catch (error) {
      showInfo("Error al actualizar el Dashboard", error.message);
      return false;
    }
  }

  function syncProvider() {
    if (!getSafeUi()) return false;

    if (!Core.isSystemInstalled()) {
      showInfo(UiText.dialogs.nothingToResetTitle, UiText.dialogs.nothingToResetMessage);
      return false;
    }

    // Sin proveedor conectado (instalación limpia) no se debe intentar sincronizar
    // ni pedir credenciales del proveedor por defecto.
    if (!Core.hasActiveProvider()) {
      showInfo(UiText.dialogs.noProviderTitle, UiText.dialogs.noProviderMessage);
      return false;
    }

    try {
      const provider = ProviderGateway.getProvider();

      // Confirmación explícita antes de tocar los datos importados
      if (!confirm(UiText.dialogs.syncConfirmTitle, UiText.format(UiText.dialogs.syncConfirmPrompt, { provider: provider.label }))) return false;

      const credentials = ProviderGateway.getCredentials(provider);

      if (!credentials) return false;

      const prepared = SyncGateway.runSynchronizedSync(provider, credentials);
      DashboardCore.refreshDashboard();

      showToast(
        UiText.format(UiText.toasts.syncComplete, { records: prepared.totalRecords, provider: provider.label }),
        UiText.toasts.syncTitle,
        Styles.ux.toastDurationSeconds
      );
      return prepared;

    } catch (error) {
      showInfo(describeErrorTitle_(error), error.message);
      return false;
    }
  }

  function resetData() {
    if (!Core.isSystemInstalled()) {
      showInfo(UiText.dialogs.nothingToResetTitle, UiText.dialogs.nothingToResetMessage);
      return false;
    }
    return withSuperadmin("RESET_DATA", () => {
      const ui = getSafeUi();
      const answer = askText(UiText.dialogs.resetTitle, UiText.dialogs.resetPrompt);
      if (!answer || answer.getSelectedButton() !== ui.Button.OK || answer.getResponseText().trim() !== "BORRAR DATOS") return false;

      Core.clearManagedData();
      DashboardCore.refreshDashboard();
      showInfo(UiText.dialogs.resetDoneTitle, UiText.dialogs.resetDoneMessage);
      return true;
    });
  }

  function uninstallSystem() {
    if (!Core.isSystemInstalled() && !Core.isSystemCorrupted()) {
      showInfo(UiText.dialogs.alreadyUninstalledTitle, UiText.dialogs.alreadyUninstalledMessage);
      return false;
    }
    return withSuperadmin("UNINSTALL", () => {
      const ui = getSafeUi();
      const answer = askText(UiText.dialogs.uninstallTitle, UiText.dialogs.uninstallPrompt);
      if (!answer || answer.getSelectedButton() !== ui.Button.OK || answer.getResponseText().trim() !== "BORRAR TODO") return false;

      // PRESERVACIÓN INTELIGENTE DE LICENCIA:
      // Si el usuario adquirió una licencia comercial, le consultamos explícitamente si desea conservarla
      let preserveLicense = true;
      const isUnlocked = typeof ProviderGateway !== "undefined" && ProviderGateway.isProviderUnlocked("STEL_ORDER");
      if (isUnlocked) {
        preserveLicense = confirm(
          UiText.dialogs.uninstallKeepLicenseTitle,
          UiText.dialogs.uninstallKeepLicensePrompt
        );
      }

      Installation.uninstallSystem({ preserveLicense });
      triggerMenuRebuild();
      showInfo(UiText.dialogs.uninstallDoneTitle, UiText.dialogs.uninstallDoneMessage);
      return true;
    });
  }

  /** Rellena por palabras clave el Tipo de Flujo de las filas en blanco de Gastos/Ingresos Recurentes. */
  function classifyFlowTypes() {
    if (!Core.isSystemInstalled()) {
      showInfo(UiText.dialogs.nothingToResetTitle, UiText.dialogs.nothingToResetMessage);
      return false;
    }

    if (!confirm(UiText.dialogs.classifyFlowTypesTitle, UiText.dialogs.classifyFlowTypesPrompt)) return false;

    const result = CashflowMatrix.classifyFlowTypes(SpreadsheetApp.getActiveSpreadsheet());
    const details = result.gastos.details.concat(result.ingresos.details);

    if (details.length === 0) {
      showInfo(UiText.dialogs.classifyFlowTypesTitle, UiText.dialogs.classifyFlowTypesNothingToDo);
      return true;
    }

    showInfo(UiText.dialogs.classifyFlowTypesTitle, UiText.format(UiText.dialogs.classifyFlowTypesDone, { count: details.length, details: details.join("\n") }));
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
        UiText.dialogs.migratePrompt
      );
      if (!response || response.getSelectedButton() !== ui.Button.OK) return false;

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
        showInfo(UiText.dialogs.migrateTitle, "El documento seleccionado es este mismo Dashboard. No es necesario migrar.");
        return false;
      }

      if (!confirm(UiText.dialogs.migrateConfirmTitle, UiText.dialogs.migrateConfirmPrompt)) {
        return false;
      }

      const targetSheets = [
        "Gastos Fijos",
        "Ingresos Recurentes",
        "Bancos",
        "Equipo",
        "Ajustes de Saldo",
        "Inventario",
        "Ajustes"
      ];

      const report = [];

      targetSheets.forEach(sheetName => {
        const sourceSheet = sourceSs.getSheetByName(sheetName);
        const targetSheet = targetSs.getSheetByName(sheetName);

        if (!sourceSheet || !targetSheet) return;

        const sourceLastRow = sourceSheet.getLastRow();
        const sourceLastCol = sourceSheet.getLastColumn();

        if (sourceLastRow >= 2 && sourceLastCol >= 1) {
          const numDataRows = sourceLastRow - 1;
          const sourceData = sourceSheet.getRange(2, 1, numDataRows, sourceLastCol).getValues();

          const targetLastRow = targetSheet.getLastRow();
          if (targetLastRow >= 2) {
            targetSheet.getRange(2, 1, targetLastRow - 1, targetSheet.getLastColumn()).clearContent();
          }

          targetSheet.getRange(2, 1, numDataRows, sourceLastCol).setValues(sourceData);
          report.push(`• ${sheetName}: ${numDataRows} fila(s)`);
        }
      });

      if (report.length === 0) {
        showInfo(UiText.dialogs.migrateTitle, "No se encontraron datos manuales para transferir en el documento seleccionado.");
        return false;
      }

      if (typeof DashboardCore !== "undefined" && DashboardCore.refreshDashboard) {
        DashboardCore.refreshDashboard();
      }

      showInfo(
        UiText.dialogs.migrateSuccessTitle,
        UiText.format(UiText.dialogs.migrateSuccessMessage, { details: report.join("\n") })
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

    const lines = [
      "========================================",
      `ESTADO GENERAL: ${health.installed ? "✅ INSTALADO Y OPERATIVO" : (health.corrupted ? "⚠️ DAÑADO / INCOMPLETO" : "❌ NO INSTALADO")}`,
      `Versión del Sistema: v${health.version}`,
      `Modo de Instalación: ${health.installMode}`,
      "========================================",
      "",
      `📁 HOJAS DEL SISTEMA: ${health.sheets.present}/${health.sheets.total} presentes`,
    ];

    if (health.sheets.missing.length > 0) {
      lines.push(`⚠️ Faltan ${health.sheets.missing.length} hojas: ${health.sheets.missing.join(", ")}`);
      lines.push("👉 Sugerencia: Ejecuta «Reparar estructura» en el menú de Mantenimiento.");
    } else {
      lines.push("✅ Todas las hojas requeridas existen.");
    }

    lines.push("");
    lines.push(`🧮 MOTOR FINANCIERO: ${health.engine.totalMetrics - health.engine.missingRanges.length}/${health.engine.totalMetrics} rangos enlazados`);
    if (health.engine.missingRanges.length > 0) {
      lines.push(`⚠️ Rangos pendientes: ${health.engine.missingRanges.slice(0, 5).join(", ")}${health.engine.missingRanges.length > 5 ? "..." : ""}`);
    } else {
      lines.push("✅ Fórmulas del motor y rangos con nombre sincronizados.");
    }

    lines.push("");
    lines.push(`🔌 PROVEEDOR DE DATOS: ${health.provider.label}`);
    if (health.provider.credentials) {
      lines.push(`• API Key: ${health.provider.credentials.maskedKey}`);
    }
    lines.push(`• Licencia: ${health.provider.isUnlocked ? "✅ Desbloqueada de por vida" : "🔒 Requiere licencia comercial"}`);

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
      showInfo(UiText.dialogs.noProviderTitle, UiText.dialogs.noProviderMessage);
      return false;
    }

    const provider = ProviderGateway.getProvider();
    const credState = ProviderGateway.getActiveCredentialsState(provider);

    const promptText = UiText.format(UiText.dialogs.apiKeyConfigPrompt, {
      provider: provider.label,
      maskedKey: credState.maskedKey
    });

    const response = askText(UiText.dialogs.apiKeyConfigTitle, promptText);
    if (!response || response.getSelectedButton() !== ui.Button.OK) return false;

    const newKey = response.getResponseText().trim();
    if (!newKey) {
      showToast("Operación cancelada: no se modificó la API Key.", "Configuración", 3);
      return false;
    }

    try {
      const creds = { apiKey: newKey, baseUrl: credState.baseUrl || provider.defaultBaseUrl || "" };
      provider.testConnection(creds);
      ProviderGateway.persistCredentials(provider, creds);
      showInfo(
        UiText.dialogs.apiKeyConfigTitle,
        UiText.format(UiText.dialogs.apiKeyConfigSuccess, { provider: provider.label })
      );
      return true;
    } catch (err) {
      showInfo("Error al validar API Key", `No se pudo conectar con ${provider.label}:\n\n${err.message}`);
      return false;
    }
  }

  /**
   * Permite consultar el estado de la licencia de STEL Order o actualizar la clave.
   */
  function manageLicense() {
    const ui = getSafeUi();
    if (!ui) return false;

    const isUnlocked = ProviderGateway.isProviderUnlocked("STEL_ORDER");
    if (!isUnlocked) {
      return activateLicense();
    }

    const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;
    const key = propGet("STEL_ORDER_LICENSE_KEY") || "";
    const masked = ProviderGateway.maskApiKey(key);

    const promptText = UiText.format(UiText.dialogs.licenseStatusActiveMessage, { key: masked });
    const response = askText(UiText.dialogs.licenseStatusTitle, promptText);
    if (!response || response.getSelectedButton() !== ui.Button.OK) return true;

    const newKey = response.getResponseText().trim();
    if (newKey && newKey !== key) {
      if (typeof LicenseClient !== "undefined" && typeof LicenseClient.activate === "function") {
        const result = LicenseClient.activate(newKey);
        if (result.success) {
          triggerMenuRebuild();
          showInfo(UiText.dialogs.licenseSuccessTitle, result.message || UiText.dialogs.licenseSuccessMessage);
        } else {
          showInfo(UiText.dialogs.licenseInvalidTitle, result.message || UiText.dialogs.licenseInvalidMessage);
        }
      }
    }
    return true;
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
    confirm,
    showInfo,
    selectProvider,
    selectInstallMode,
    activateLicense
  });
})();

// ============================================================================
// PUENTES GLOBALES (Requeridos por Google Apps Script)
// ============================================================================
// Google Sheets requiere que las funciones enlazadas a menús y triggers nativos
// vivan en el ámbito global. Estas funciones actúan como simples delegados.

/** Trigger nativo de inicialización de Google Sheets. */
function onOpen(e) {
  if (typeof MenuBuilder !== "undefined" && MenuBuilder.build) MenuBuilder.build();
  else if (typeof createMenu === "function") createMenu();
}

// Delegados de Menú
function uiInstallSystem() { return UiActions.installSystem(); }
function uiRepairSystem() { return UiActions.repairSystem(); }
function uiReconfigureSystem() { return UiActions.reconfigureSystem(); }
function uiResetFormats() { return UiActions.resetFormats(); }
function uiRefreshDashboard() { return UiActions.refreshDashboard(); }
function uiSyncProvider() { return UiActions.syncProvider(); }
function uiResetData() { return UiActions.resetData(); }
function uiUninstallSystem() { return UiActions.uninstallSystem(); }
function uiClassifyFlowTypes() { return UiActions.classifyFlowTypes(); }
function uiActivateLicense() { return UiActions.activateLicense(); }
function uiManageLicense() { return UiActions.manageLicense(); }
function uiDiagnoseSystem() { return UiActions.diagnoseSystem(); }
function uiConfigureApiKey() { return UiActions.configureApiKey(); }
function uiMigrateData() { return UiActions.migrateData(); }

// Delegados para uso cruzado en 53_Installation.js (Compatibilidad)
function uiConfirm(title, prompt) { return UiActions.confirm(title, prompt); }
function uiShowInfo(title, message) { return UiActions.showInfo(title, message); }
function uiSelectProvider() { return UiActions.selectProvider(); }
function uiSelectInstallMode() { return UiActions.selectInstallMode(); }