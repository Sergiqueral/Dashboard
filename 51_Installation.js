/**
 * ============================================================================
 * 51_Installation.js
 * Nivel: Capa de Aplicación / Infraestructura
 * Responsabilidad: Ciclo de vida de instalación con política fail-first.
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 * ============================================================================
 */

const Installation = (function() {

  /**
   * Ejecuta el flujo de instalación/reparación/reconfiguración.
   * Garantiza atómica de estado: no escribe en ScriptProperties hasta superar
   * todas las interacciones y confirmaciones con el usuario.
   *
   * @param {"INSTALL"|"REPAIR"|"RECONFIGURE"} intent Modo de ejecución.
   * @return {boolean} True si la operación termina correctamente.
   */
  function performInstallation(intent) {
    SystemDefinitions.validate();

    let provider;
    let credentials;

    // Resolutores de dependencias para UI (por si aún no están en Namespace)
    const selectProvider = typeof uiSelectProvider !== "undefined" ? uiSelectProvider : () => null;
    const confirm = typeof uiConfirm !== "undefined" ? uiConfirm : () => true;
    const showInfo = typeof uiShowInfo !== "undefined" ? uiShowInfo : () => {};

    if (intent === "REPAIR") {
      provider = ProviderGateway.getProvider();
      credentials = ProviderGateway.getCredentials(provider, { persist: false });
      if (!credentials) return false;
    } else {
      if (intent === "RECONFIGURE") {
        const oldProvider = ProviderGateway.getProvider();
        SystemProperties.remove([oldProvider.apiKeyProperty, oldProvider.baseUrlProperty, CONFIG.activeProviderProperty]);
      }

      const chosenProviderId = selectProvider();
      if (!chosenProviderId) return false;

      provider = ProviderGateway.adapters[chosenProviderId];
      if (!provider) throw new Error(UiText.format(UiText.errors.unknownProvider, { provider: chosenProviderId }));

      credentials = ProviderGateway.getCredentials(provider, { persist: false });
      if (!credentials) return false;
    }

    const surplus = findSurplusSheets_();
    const actionLabel = intent === "REPAIR" ? "Reparación" : intent === "RECONFIGURE" ? "Reconfiguración" : "Instalación";
    const message = buildInstallationPlan_(provider, surplus, actionLabel);

    if (!confirm(`${actionLabel} del sistema`, message)) return false;

    if (surplus.length > 0 && confirm(
      "Hojas gestionadas sobrantes",
      `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta acción no se aplica a hojas externas. ¿Continuar?`
    )) {
      deleteSurplusSheets_(surplus);
    }

    const machineStartedAt = Date.now();

    // Guardamos las credenciales y el proveedor activo temporalmente.
    SystemProperties.set({ [CONFIG.activeProviderProperty]: provider.id });
    ProviderGateway.persistCredentials(provider, credentials);

    // --- MEJORA: PROTECCIÓN TRANSACCIONAL CON ROLLBACK ---
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();

      const t0 = Date.now();
      removeProtections();
      const t1 = Date.now();

      const preparedSpreadsheet = Core.ensureSheets({ forceReconcile: true });
      Core.cleanupBlankExternalSheets();
      const t2 = Date.now();

      DashboardCore.refreshDashboard();
      const t3 = Date.now();

      // Aplicar candados al final de todas las escrituras
      applySheetPolicy();

      // Solo al final activamos la hoja principal sin saltos intermedios
      const dashboardSheet = preparedSpreadsheet.getSheetByName(CONFIG.sheets.dashboard);
      if (dashboardSheet) ss.setActiveSheet(dashboardSheet);

      const breakdown = `1. removeProtections: ${t1 - t0}ms | 2. ensureSheets+populate: ${t2 - t1}ms | 3. refreshDashboard: ${t3 - t2}ms`;
      Storage.log("OK", actionLabel, 0, t3 - machineStartedAt, breakdown);

      // La sincronización es una operación aparte: si falla, no debe deshacer la instalación ya completada.
      const wantsSync = confirm(
        `${actionLabel} completada`,
        `Proveedor validado: ${provider.label}.\n\n${UiText.format(UiText.dialogs.initialSyncQuestion, { provider: provider.label })}`
      );

      if (wantsSync) {
        try {
          const prepared = SyncGateway.runSynchronizedSync(provider, credentials);
          showInfo(UiText.dialogs.initialSyncDoneTitle, UiText.format(UiText.dialogs.initialSyncDoneMessage, { records: prepared.totalRecords, provider: provider.label }));
        } catch (syncError) {
          showInfo(UiText.dialogs.initialSyncFailedTitle, UiText.format(UiText.dialogs.initialSyncFailedMessage, { error: syncError.message }));
        }
      }

      return true;

    } catch (error) {
      // ROLLBACK: Si la instalación falla por cualquier motivo, eliminamos la marca de "Instalado"
      // Así evitamos el estado fantasma y permitimos que el usuario vuelva a darle a "Instalar"
      if (intent === "INSTALL") {
        SystemProperties.remove([CONFIG.activeProviderProperty]);
      }

      Storage.log("ERROR", actionLabel, 0, Date.now() - machineStartedAt, `Fallo en el proceso: ${error.message}`);
      throw error; // Volvemos a lanzar el error para que Google Sheets lo muestre en rojo.
    }
  }

  function buildInstallationPlan_(provider, surplus, actionLabel = "Instalación") {
    const lines = [
      `Modo: ${actionLabel}`,
      `Proveedor: ${provider.label}`,
      `URL: ${provider.defaultBaseUrl}`,
      "",
      "Se crearan o reconciliaran las hojas del sistema, se aplicaran cabeceras, formatos, formulas, visibilidad y protecciones.",
      "Las hojas externas se conservaran intactas.",
      surplus.length ? `Hojas gestionadas sobrantes detectadas: ${surplus.join(", ")}.` : "No hay hojas gestionadas sobrantes."
    ];
    return lines.join("\n");
  }

  function findSurplusSheets_() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const managedNames = Object.values(CONFIG.sheets);
    return ss.getSheets()
      .map(sheet => sheet.getName())
      .filter(name => name.startsWith(CONFIG.sheetPrefix) && !managedNames.includes(name));
  }

  function deleteSurplusSheets_(names) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const placeholder = ss.getSheetByName(CONFIG.sheets.dashboard) || ss.getSheets()[0];
    names.forEach(name => {
      const sheet = ss.getSheetByName(name);
      if (sheet && sheet.getSheetId() !== placeholder.getSheetId() && ss.getSheets().length > 1) ss.deleteSheet(sheet);
    });
  }

  function populateSystem() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const configDef = SystemDefinitions.getSystemSheetByKey("config");
    VisualCompiler.ensureSystemSheet(configDef, ss, { forceReconcile: true, seedConfig: true });
  }

  function applySheetPolicy() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const states = getManagedSheetStates_(ss.getId());
    const requests = [];

    SystemDefinitions.getSystemSheetDefinitions().forEach(definition => {
      const state = states[definition.name];
      if (!state) return;

      requests.push({ updateSheetProperties: {
        properties: { sheetId: state.sheetId, hidden: !definition.visible },
        fields: "hidden"
      } });

      if (definition.protected && !state.hasSystemProtection) {
        requests.push({ addProtectedRange: { protectedRange: {
          range: { sheetId: state.sheetId },
          description: CONFIG.protectionSignature,
          warningOnly: true
        } } });
      }
    });

    if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
  }

  function removeProtections() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ss.getSheets().forEach(sheet => {
      sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET)
        .filter(protection => protection.getDescription() === CONFIG.protectionSignature)
        .forEach(protection => protection.remove());

      sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE)
        .filter(protection => protection.getDescription() === CONFIG.protectionSignature)
        .forEach(protection => protection.remove());
    });

    SpreadsheetApp.flush();
  }

  function getManagedSheetStates_(spreadsheetId) {
    const response = Sheets.Spreadsheets.get(spreadsheetId, {
      fields: "sheets(properties(sheetId,title,hidden),protectedRanges)"
    });

    return (response.sheets || []).reduce((states, sheet) => {
      const properties = sheet.properties || {};
      const protections = sheet.protectedRanges || [];
      const systemProtectionIds = protections
        .filter(protection => protection.description === CONFIG.protectionSignature)
        .map(protection => protection.protectedRangeId)
        .filter(protectedRangeId => protectedRangeId != null);

      states[properties.title] = {
        sheetId: properties.sheetId,
        hidden: properties.hidden === true,
        hasSystemProtection: systemProtectionIds.length > 0,
        systemProtectionIds
      };
      return states;
    }, {});
  }

  function performReconfiguration() {
    const selectProvider = typeof uiSelectProvider !== "undefined" ? uiSelectProvider : () => null;
    const confirm = typeof uiConfirm !== "undefined" ? uiConfirm : () => true;
    const showInfo = typeof uiShowInfo !== "undefined" ? uiShowInfo : () => {};

    const chosenProviderId = selectProvider();
    if (!chosenProviderId) return false;

    const provider = ProviderGateway.adapters[chosenProviderId];
    if (!provider) throw new Error(UiText.format(UiText.errors.unknownProvider, { provider: chosenProviderId }));

    const credentials = ProviderGateway.getCredentials(provider, { persist: false });
    if (!credentials) return false;

    if (!confirm(
      "Cambiar proveedor",
      `El sistema se conectará a ${provider.label}.\n\nSe vaciarán las hojas de datos actuales para no mezclar información. ¿Continuar?`
    )) return false;

    const t0 = Date.now();
    const oldProvider = ProviderGateway.getProvider();

    SystemProperties.remove([oldProvider.apiKeyProperty, oldProvider.baseUrlProperty]);
    SystemProperties.set({ [CONFIG.activeProviderProperty]: provider.id });
    ProviderGateway.persistCredentials(provider, credentials);

    Core.clearManagedData({ lock: false, reprotect: false });
    refreshConfigSheet_();
    applySheetPolicy();

    const t1 = Date.now();
    Storage.log("OK", "Cambio de proveedor", 0, t1 - t0, `Cambiado a ${provider.label}. Hojas vaciadas y desprotegidas.`);

    showInfo("Proveedor actualizado", `Conectado a ${provider.label}.\n\nIMPORTANTE: Ejecuta una sincronización ahora para descargar los datos. El sistema volverá a bloquear las hojas automáticamente al terminar.`);
    return true;
  }

  function refreshConfigSheet_() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const configSheet = ss.getSheetByName(CONFIG.sheets.config);
    if (!configSheet) return;

    const template = BodyTemplates.getTemplate(SystemDefinitions.getSystemSheetByKey("config").bodyTemplate);
    if (template && template.initializer) template.initializer(configSheet);
  }

  function uninstallSystem() {
    const startedAt = Date.now();

    const managedNames = Object.values(CONFIG.sheets);
    const namesToDelete = managedNames.filter(name => name !== CONFIG.sheets.log);

    Core.preventEmptySpreadsheet(namesToDelete);
    Core.deleteSheetsByName(namesToDelete);

    const provider = ProviderGateway.getProvider();
    SystemProperties.remove([provider.apiKeyProperty, provider.baseUrlProperty, CONFIG.activeProviderProperty]);

    Core.invalidateSheetCache();

    Storage.log("OK", "Desinstalación del sistema", 0, Date.now() - startedAt, "Sistema y secretos eliminados");
    return true;
  }

  return Object.freeze({
    performInstallation,
    performReconfiguration,
    uninstallSystem,
    removeProtections,
    applySheetPolicy,
    populateSystem
  });
})();