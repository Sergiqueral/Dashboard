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
   * Resuelve proveedor, credenciales y política de semillas según el modo de instalación
   * elegido por el usuario. Solo se invoca para el intent "INSTALL".
   *
   * @param {"CLEAN"|"DEMO"|"STEL_SYNC"} installMode Modo elegido en uiSelectInstallMode.
   * @return {{provider: ?Object, credentials: ?Object, seedSampleData: boolean}|null}
   *   Null si el usuario cancela la introducción de credenciales reales.
   */
  function resolveInstallMode_(installMode) {
    if (installMode === "CLEAN") {
      // Instalación limpia: ni proveedor conectado ni datos de muestra en las hojas manuales.
      return { provider: null, credentials: null, seedSampleData: false };
    }

    if (installMode === "DEMO") {
      // Empresa de ejemplo: proveedor Mock local (sin credenciales reales) + semillas de todo tipo.
      const provider = ProviderGateway.adapters.MOCK_ERP;
      const credentials = { apiKey: "DEMO-LOCAL", baseUrl: provider.defaultBaseUrl };
      provider.testConnection(credentials);
      return { provider, credentials, seedSampleData: true };
    }

    if (installMode === "STEL_SYNC") {
      // Datos reales: se piden credenciales reales de Stel Order y no se siembra ningún dato de muestra.
      const provider = ProviderGateway.adapters.STEL_ORDER;
      const credentials = ProviderGateway.getCredentials(provider, { persist: false });
      if (!credentials) return null;
      return { provider, credentials, seedSampleData: false };
    }

    throw new Error(UiText.format(UiText.errors.unknownInstallMode, { mode: String(installMode) }));
  }

  /**
   * Ejecuta el flujo de instalación/reparación/reconfiguración.
   * Garantiza atómica de estado: no escribe en ScriptProperties hasta superar
   * todas las interacciones y confirmaciones con el usuario.
   *
   * @param {"INSTALL"|"REPAIR"|"RECONFIGURE"} intent Modo de ejecución.
   * @param {"CLEAN"|"DEMO"|"STEL_SYNC"} [installMode] Solo aplica al intent "INSTALL":
   *   elección del usuario entre instalación limpia, con datos de ejemplo o sincronización real.
   * @return {boolean} True si la operación termina correctamente.
   */
  function performInstallation(intent, installMode) {
    SystemDefinitions.validate();

    let provider = null;
    let credentials = null;
    let seedSampleData = true;

    // Resolutores de dependencias para UI (por si aún no están en Namespace)
    const selectProvider = typeof uiSelectProvider !== "undefined" ? uiSelectProvider : () => null;
    const confirm = typeof uiConfirm !== "undefined" ? uiConfirm : () => true;
    const showInfo = typeof uiShowInfo !== "undefined" ? uiShowInfo : () => {};

    if (intent === "REPAIR") {
      // La reparación jamás debe sembrar datos de ejemplo salvo que la instalación original fuera la demo.
      seedSampleData = SystemProperties.get(CONFIG.installationModeProperty) === "DEMO";

      // Solo validamos credenciales si hay un proveedor realmente configurado:
      // las instalaciones limpias no lo tienen y no deben pedir ninguna API Key.
      if (SystemProperties.has(CONFIG.activeProviderProperty)) {
        provider = ProviderGateway.getProvider();
        credentials = ProviderGateway.getCredentials(provider, { persist: false });
        if (!credentials) return false;
      }
    } else if (intent === "RECONFIGURE") {
      seedSampleData = SystemProperties.get(CONFIG.installationModeProperty) === "DEMO";

      const oldProvider = ProviderGateway.getProvider();
      SystemProperties.remove([oldProvider.apiKeyProperty, oldProvider.baseUrlProperty, CONFIG.activeProviderProperty]);

      const chosenProviderId = selectProvider();
      if (!chosenProviderId) return false;

      provider = ProviderGateway.adapters[chosenProviderId];
      if (!provider) throw new Error(UiText.format(UiText.errors.unknownProvider, { provider: chosenProviderId }));

      credentials = ProviderGateway.getCredentials(provider, { persist: false });
      if (!credentials) return false;
    } else {
      // INSTALL: el modo elegido por el usuario decide proveedor, credenciales y semillas.
      const resolved = resolveInstallMode_(installMode);
      if (!resolved) return false;

      provider = resolved.provider;
      credentials = resolved.credentials;
      seedSampleData = resolved.seedSampleData;
    }

    const surplus = findSurplusSheets_();
    const actionLabel = intent === "REPAIR" ? "Reparación" : intent === "RECONFIGURE" ? "Reconfiguración" : "Instalación";
    const message = buildInstallationPlan_(provider, surplus, actionLabel, installMode);

    if (!confirm(`${actionLabel} del sistema`, message)) return false;

    if (surplus.length > 0 && confirm(
      "Hojas gestionadas sobrantes",
      `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta acción no se aplica a hojas externas. ¿Continuar?`
    )) {
      deleteSurplusSheets_(surplus);
    }

    const machineStartedAt = Date.now();

    // Guardamos el modo de instalación elegido y, si existe, el proveedor y sus credenciales.
    // En modo limpio ("CLEAN") no hay proveedor: se configurará más adelante desde "Cambiar proveedor".
    if (intent === "INSTALL") {
      SystemProperties.set({ [CONFIG.installationModeProperty]: installMode });
    }
    if (provider) {
      SystemProperties.set({ [CONFIG.activeProviderProperty]: provider.id });
      ProviderGateway.persistCredentials(provider, credentials);
    }

    // --- MEJORA: PROTECCIÓN TRANSACCIONAL CON ROLLBACK ---
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();

      const t0 = Date.now();
      removeProtections();
      const t1 = Date.now();

      const preparedSpreadsheet = Core.ensureSheets({ forceReconcile: true, seedSampleData });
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

      if (provider && credentials) {
        // La sincronización es una operación aparte: si falla, no debe deshacer la instalación ya completada.
        // En modo demo se ejecuta directamente (datos locales, instantáneos y sin riesgo).
        const wantsSync = installMode === "DEMO" || confirm(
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
      } else if (intent === "INSTALL") {
        // Instalación limpia: no hay proveedor ni sincronización que ofrecer.
        showInfo(UiText.dialogs.installCleanDoneTitle, UiText.dialogs.installCleanDoneMessage);
      } else {
        // Reparación/Reconfiguración completada sin proveedor conectado.
        showInfo(UiText.dialogs.repairNoProviderDoneTitle, UiText.dialogs.repairNoProviderDoneMessage);
      }

      return true;

    } catch (error) {
      // ROLLBACK: Si la instalación falla por cualquier motivo, eliminamos la marca de "Instalado"
      // Así evitamos el estado fantasma y permitimos que el usuario vuelva a darle a "Instalar"
      if (intent === "INSTALL") {
        SystemProperties.remove([CONFIG.activeProviderProperty, CONFIG.installationModeProperty]);
      }

      Storage.log("ERROR", actionLabel, 0, Date.now() - machineStartedAt, `Fallo en el proceso: ${error.message}`);
      throw error; // Volvemos a lanzar el error para que Google Sheets lo muestre en rojo.
    }
  }

  const INSTALL_MODE_LABELS_ = Object.freeze({
    CLEAN: "Instalación limpia (sin datos de ejemplo ni proveedor conectado)",
    DEMO: "Con datos de ejemplo (empresa demo simulada)",
    STEL_SYNC: "Sincronización con Stel Order (datos reales)"
  });

  function buildInstallationPlan_(provider, surplus, actionLabel = "Instalación", installMode) {
    const lines = [
      `Modo: ${actionLabel}`,
      installMode && INSTALL_MODE_LABELS_[installMode] ? `Tipo de instalación: ${INSTALL_MODE_LABELS_[installMode]}` : null,
      provider ? `Proveedor: ${provider.label}` : "Proveedor: ninguno (se configurará más adelante desde «Cambiar proveedor»)",
      provider ? `URL: ${provider.defaultBaseUrl}` : null,
      "",
      "Se crearan o reconciliaran las hojas del sistema, se aplicaran cabeceras, formatos, formulas, visibilidad y protecciones.",
      "Las hojas externas se conservaran intactas.",
      surplus.length ? `Hojas gestionadas sobrantes detectadas: ${surplus.join(", ")}.` : "No hay hojas gestionadas sobrantes."
    ];
    return lines.filter(line => line !== null).join("\n");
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

  /**
   * Restaura exclusivamente la presentación de las hojas gestionadas.
   * No crea hojas, no redimensiona la cuadrícula y no escribe valores ni fórmulas.
   *
   * Las hojas derivadas (Dashboard y Matriz_Cashflow) se regeneran después del
   * formateo; las hojas de entrada conservan íntegramente sus datos manuales.
   */
  function resetFormats() {
    SystemDefinitions.validate();

    const startedAt = Date.now();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const requests = [];

    SystemDefinitions.getSystemSheetDefinitions().forEach(definition => {
      const sheet = ss.getSheetByName(definition.name);
      if (!sheet) return;

      const maxRows = sheet.getMaxRows();
      const maxColumns = sheet.getMaxColumns();

      // Estas operaciones eliminan únicamente presentación; nunca valores,
      // fórmulas, notas ni validaciones introducidas fuera de rangos del sistema.
      sheet.getRange(1, 1, maxRows, maxColumns).clearFormat();
      sheet.getBandings().forEach(banding => banding.remove());
      sheet.setConditionalFormatRules([]);

      const metadata = {
        sheetId: sheet.getSheetId(),
        index: sheet.getIndex() - 1,
        maxRows,
        maxColumns,
        hidden: sheet.isSheetHidden(),
        hasFilter: Boolean(sheet.getFilter()),
        hasSystemProtection: sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET)
          .some(protection => protection.getDescription() === CONFIG.protectionSignature)
      };

      requests.push(...VisualCompiler.buildConfiguredSheet(sheet, definition, {
        created: false,
        formatOnly: true,
        metadata
      }));
    });

    SpreadsheetApp.flush();
    if (requests.length > 0) {
      Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
    }

    // El Dashboard y su matriz son salidas derivadas, no zonas de entrada manual.
    // Se redibujan para recuperar sus componentes visuales avanzados.
    DashboardCore.refreshDashboard();
    applySheetPolicy();

    Storage.log(
      "OK",
      "Restablecimiento de formato",
      0,
      Date.now() - startedAt,
      "Formatos restaurados sin modificar datos ni fórmulas de las hojas de entrada."
    );
    return true;
  }

  function uninstallSystem() {
    const startedAt = Date.now();

    const managedNames = Object.values(CONFIG.sheets);
    const namesToDelete = managedNames.filter(name => name !== CONFIG.sheets.log);

    Core.preventEmptySpreadsheet(namesToDelete);
    Core.deleteSheetsByName(namesToDelete);

    // Limpieza total de estado sin depender de getProvider() (que resolvería un proveedor
    // por defecto en instalaciones limpias): credenciales de TODOS los proveedores registrados,
    // marcas de instalación y contraseña de superadmin.
    const propertiesToRemove = [CONFIG.activeProviderProperty, CONFIG.installationModeProperty, Security.settings.superadminPasswordProperty];
    Object.keys(ProviderGateway.adapters).forEach(adapterId => {
      const adapter = ProviderGateway.adapters[adapterId];
      if (adapter) propertiesToRemove.push(adapter.apiKeyProperty, adapter.baseUrlProperty);
    });
    SystemProperties.remove(propertiesToRemove);

    Core.invalidateSheetCache();

    Storage.log("OK", "Desinstalación del sistema", 0, Date.now() - startedAt, "Sistema y secretos eliminados");
    return true;
  }

  return Object.freeze({
    performInstallation,
    performReconfiguration,
    uninstallSystem,
    resetFormats,
    removeProtections,
    applySheetPolicy,
    populateSystem
  });
})();