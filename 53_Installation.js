/**
 * ============================================================================
 * 53_Installation.js
 * Nivel: Capa de Presentación / Orquestación de Instalación
 * Responsabilidad: Ciclo de vida de instalación (Modo Limpio, Demo y ERP).
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 * ============================================================================
 */

const Installation = (function () {
  /** Devuelve el proveedor activo si existe y sigue registrado; si no, null. */
  function getActiveProviderOrNull_() {
    const providerId = SystemProperties.get(CONFIG.storageKeys.activeProvider);
    if (!providerId) return null;
    const provider = ProviderGateway.adapters[providerId];
    return provider || null;
  }

  /**
   * Resuelve proveedor, credenciales y política de semillas según el modo de instalación
   * elegido por el usuario. Solo se invoca para el intent "INSTALL".
   *
   * @param {string} installMode Modo elegido en uiSelectInstallMode.
   * @return {{provider: ?Object, credentials: ?Object, seedSampleData: boolean, syncImmediately: boolean}|null}
   *   Null si el usuario cancela la introducción de credenciales reales.
   */
  function resolveInstallMode_(installMode, options) {
    if (installMode === "CLEAN") {
      // Instalación limpia: ni proveedor conectado ni datos de muestra en las hojas manuales.
      return {
        provider: null,
        credentials: null,
        seedSampleData: false,
        syncImmediately: false,
      };
    }

    const mockId =
      (typeof MockProvider !== "undefined" && MockProvider.id) ||
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.DEFAULT_PROVIDER_ID) ||
      "MOCK_ERP";

    // Compatibilidad con instalaciones iniciadas desde versiones anteriores o modales
    let normalizedMode = installMode;
    if (
      installMode === "DEMO" ||
      installMode === "MOCK" ||
      installMode === mockId
    ) {
      normalizedMode = `PROVIDER:${mockId}`;
    } else if (
      normalizedMode &&
      normalizedMode.indexOf("PROVIDER:") !== 0 &&
      typeof ProviderGateway !== "undefined" &&
      ProviderGateway.adapters &&
      ProviderGateway.adapters[normalizedMode]
    ) {
      normalizedMode = `PROVIDER:${normalizedMode}`;
    }

    if (normalizedMode.indexOf("PROVIDER:") === 0) {
      const providerId = normalizedMode.substring("PROVIDER:".length);
      const provider = ProviderGateway.adapters[providerId];
      if (!provider)
        throw new Error(
          UiText.format(UiText.errors.unknownProvider, {
            provider: providerId,
          }),
        );

      const installation = provider.installation || {};
      let credentials;
      if (installation.credentials) {
        credentials = {
          apiKey: installation.credentials.apiKey,
          baseUrl: installation.credentials.baseUrl || provider.defaultBaseUrl,
        };
        provider.testConnection(credentials);
      } else if (options && options.credentials) {
        credentials = options.credentials;
        if (typeof provider.testConnection === "function") {
          try {
            provider.testConnection(credentials);
          } catch (_) {}
        }
      } else {
        const existingKey = SystemProperties.get(provider.apiKeyProperty);
        if (existingKey) {
          credentials = {
            apiKey: existingKey,
            baseUrl: SystemProperties.get(
              provider.baseUrlProperty,
              provider.defaultBaseUrl || "",
            ),
          };
        } else if (options && options.skipPrompt) {
          credentials = null;
        } else {
          credentials = ProviderGateway.getCredentials(provider, {
            persist: false,
            forcePrompt: true,
          });
        }
      }
      if (!credentials && !(options && options.skipPrompt)) return null;

      return {
        provider,
        credentials,
        seedSampleData: installation.seedSampleData === true,
        syncImmediately:
          installation.syncImmediately === true && Boolean(credentials),
      };
    }

    throw new Error(
      UiText.format(UiText.errors.unknownInstallMode, {
        mode: String(installMode),
      }),
    );
  }

  function installModeUsesSampleData_(installMode) {
    if (installMode === "DEMO") return true;
    if (!installMode || installMode.indexOf("PROVIDER:") !== 0) return false;

    const provider =
      ProviderGateway.adapters[installMode.substring("PROVIDER:".length)];
    return Boolean(
      provider &&
      provider.installation &&
      provider.installation.seedSampleData === true,
    );
  }

  /**
   * Ejecuta el flujo de instalación/reparación/reconfiguración.
   * Garantiza atómica de estado: no escribe en ScriptProperties hasta superar
   * todas las interacciones y confirmaciones con el usuario.
   *
   * @param {"INSTALL"|"REPAIR"|"RECONFIGURE"} intent Modo de ejecución.
   * @param {string} [installMode] Solo aplica al intent "INSTALL":
   *   elección del usuario entre instalación limpia, con datos de ejemplo o sincronización real.
   * @param {Object} [options] Opciones avanzadas de ejecución (ej. skipConfirm).
   * @return {boolean} True si la operación termina correctamente.
   */
  function performInstallation(intent, installMode, options = {}) {
    SystemDefinitions.validate();

    let provider = null;
    let credentials = null;
    let seedSampleData = true;
    let syncImmediately = false;

    // Resolutores de dependencias para UI (por si aún no están en Namespace)
    const selectProvider =
      typeof uiSelectProvider !== "undefined" ? uiSelectProvider : () => null;
    const confirm = typeof uiConfirm !== "undefined" ? uiConfirm : () => true;
    const showInfo = typeof uiShowInfo !== "undefined" ? uiShowInfo : () => {};

    if (intent === "REPAIR") {
      // La reparación jamás debe sembrar datos de ejemplo: debe preservar intactos los datos del usuario.
      seedSampleData = false;

      // Reparar es una operación local: no debe pedir API Key ni depender de que el ERP esté disponible.
      if (SystemProperties.has(CONFIG.storageKeys.activeProvider)) {
        provider = getActiveProviderOrNull_();
      }
    } else if (intent === "RECONFIGURE") {
      // La reconfiguración jamás debe sembrar datos de ejemplo.
      seedSampleData = false;

      const oldProvider = getActiveProviderOrNull_();
      if (oldProvider)
        SystemProperties.remove([
          oldProvider.apiKeyProperty,
          oldProvider.baseUrlProperty,
          CONFIG.storageKeys.activeProvider,
        ]);
      else SystemProperties.remove([CONFIG.storageKeys.activeProvider]);

      const chosenRaw = selectProvider();
      if (!chosenRaw) return false;
      const chosenProviderId =
        typeof chosenRaw === "object" ? chosenRaw.id : chosenRaw;
      if (!chosenProviderId) return false;

      provider = ProviderGateway.adapters[chosenProviderId];
      if (!provider)
        throw new Error(
          UiText.format(UiText.errors.unknownProvider, {
            provider: chosenProviderId,
          }),
        );

      credentials = ProviderGateway.getCredentials(provider, {
        persist: false,
        forcePrompt: true,
      });
      if (!credentials) return false;
    } else {
      // INSTALL: el modo elegido por el usuario decide proveedor, credenciales y semillas.
      const resolved = resolveInstallMode_(installMode, options);
      if (!resolved) return false;

      provider = resolved.provider;
      credentials = resolved.credentials;
      seedSampleData = resolved.seedSampleData;
      syncImmediately = resolved.syncImmediately;
    }

    const surplus = findSurplusSheets_();
    const actionLabel =
      intent === "REPAIR"
        ? "Reparación"
        : intent === "RECONFIGURE"
          ? "Reconfiguración"
          : "Instalación";
    const message = buildInstallationPlan_(
      provider,
      surplus,
      actionLabel,
      installMode,
    );

    // Sistema fail-first: en instalación ("INSTALL") el usuario ya confirmó su elección
    // en la tarjeta interactiva o en el selector. Validamos previamente (fail-fast) y
    // ejecutamos directamente con protección transaccional (rollback en caso de error)
    // sin interrumpir el flujo visual con una segunda confirmación redundante.
    const shouldConfirm =
      options && typeof options.skipConfirm === "boolean"
        ? !options.skipConfirm
        : intent !== "INSTALL";

    if (shouldConfirm && !confirm(`${actionLabel} del sistema`, message)) {
      return false;
    }

    if (surplus.length > 0) {
      if (shouldConfirm) {
        if (
          confirm(
            "Hojas gestionadas sobrantes",
            `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta acción no se aplica a hojas externas. ¿Continuar?`,
          )
        ) {
          deleteSurplusSheets_(surplus);
        }
      } else {
        deleteSurplusSheets_(surplus);
      }
    }

    const machineStartedAt = Date.now();

    // Guardamos el modo de instalación elegido y, si existe, el proveedor y sus credenciales.
    // En modo limpio ("CLEAN") no hay proveedor: se configurará más adelante desde "Conectar proveedor".
    if (intent === "INSTALL") {
      SystemProperties.set({
        [CONFIG.storageKeys.installationMode]: installMode,
      });
    }
    if (provider) {
      SystemProperties.set({
        [CONFIG.storageKeys.activeProvider]: provider.id,
      });
      if (credentials) {
        ProviderGateway.persistCredentials(provider, credentials);
      }
    }

    // --- MEJORA: PROTECCIÓN TRANSACCIONAL CON ROLLBACK ---
    try {
      let ss = SpreadsheetApp.getActiveSpreadsheet();

      const t0 = Date.now();
      removeProtections();
      const t1 = Date.now();

      const preparedSpreadsheet = Core.ensureSheets({
        forceReconcile: true,
        seedSampleData,
      });
      ss = preparedSpreadsheet || ss;
      Core.cleanupBlankExternalSheets(ss);
      if (
        typeof CashflowMatrix !== "undefined" &&
        typeof CashflowMatrix.build === "function"
      ) {
        CashflowMatrix.build(ss);
      }
      const t2 = Date.now();

      DashboardCore.refreshDashboard(ss);
      const t3 = Date.now();

      SpreadsheetApp.flush();

      // Aplicar candados al final de todas las escrituras
      applySheetPolicy();

      // Solo al final activamos la hoja principal sin saltos intermedios con referencia fresca
      try {
        const freshSs = ss || SpreadsheetApp.getActiveSpreadsheet();
        if (freshSs) {
          const dashboardSheet = freshSs.getSheetByName(
            SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.DASHBOARD),
          );
          if (dashboardSheet) {
            freshSs.setActiveSheet(dashboardSheet);
          }
        }
      } catch (ignored) {}

      const breakdown = `1. removeProtections: ${t1 - t0}ms | 2. ensureSheets+populate: ${t2 - t1}ms | 3. refreshDashboard: ${t3 - t2}ms`;
      Storage.log("OK", actionLabel, 0, t3 - machineStartedAt, breakdown);

      if (provider && credentials) {
        // La sincronización es una operación aparte: si falla, no debe deshacer la instalación ya completada.
        // En modo demo se ejecuta directamente (datos locales, instantáneos y sin riesgo).
        const wantsSync =
          syncImmediately ||
          confirm(
            `${actionLabel} completada`,
            `Proveedor validado: ${provider.label}.\n\n${UiText.format(UiText.dialogs.initialSyncQuestion, { provider: provider.label })}`,
          );

        if (wantsSync) {
          try {
            const prepared = SyncGateway.runSynchronizedSync(
              provider,
              credentials,
              ss,
            );
            DashboardCore.refreshDashboard(ss);
            showInfo(
              UiText.dialogs.initialSyncDoneTitle,
              UiText.format(UiText.dialogs.initialSyncDoneMessage, {
                records: prepared.totalRecords,
                provider: provider.label,
              }),
            );
          } catch (syncError) {
            showInfo(
              UiText.dialogs.initialSyncFailedTitle,
              UiText.format(UiText.dialogs.initialSyncFailedMessage, {
                error: syncError.message,
              }),
            );
          }
        }
      } else if (intent === "INSTALL") {
        // Instalación limpia: no hay proveedor ni sincronización que ofrecer.
        showInfo(
          UiText.dialogs.installCleanDoneTitle,
          UiText.dialogs.installCleanDoneMessage,
        );
      } else if (provider) {
        // Reparación con proveedor conectado: no se sincroniza ni se valida el ERP durante una reparación.
        showInfo(
          UiText.dialogs.repairDoneTitle,
          UiText.dialogs.repairDoneMessage,
        );
      } else {
        // Reparación/Reconfiguración completada sin proveedor conectado.
        showInfo(
          UiText.dialogs.repairNoProviderDoneTitle,
          UiText.dialogs.repairNoProviderDoneMessage,
        );
      }

      return true;
    } catch (error) {
      // ROLLBACK: Si la instalación falla por cualquier motivo, eliminamos la marca de "Instalado"
      // Así evitamos el estado fantasma y permitimos que el usuario vuelva a darle a "Instalar"
      if (intent === "INSTALL") {
        const credentialProperties = provider
          ? [provider.apiKeyProperty, provider.baseUrlProperty]
          : [];
        SystemProperties.remove(
          [
            CONFIG.storageKeys.activeProvider,
            CONFIG.storageKeys.installationMode,
            Security.settings.superadminPasswordProperty,
          ].concat(credentialProperties),
        );
      }

      try {
        Storage.log(
          "ERROR",
          actionLabel,
          0,
          Date.now() - machineStartedAt,
          `Fallo en el proceso: ${error.message}`,
        );
      } catch (logErr) {
        console.warn(
          "No se pudo registrar el log de error de instalación:",
          logErr,
        );
      }
      throw error; // Volvemos a lanzar el error para que Google Sheets lo muestre en rojo.
    }
  }

  function getInstallModeLabel_(installMode) {
    if (installMode === "CLEAN")
      return "Instalación limpia (sin datos de ejemplo ni proveedor conectado)";
    if (installMode === "DEMO")
      return "Con datos de ejemplo (empresa demo simulada)";

    const option = ProviderGateway.getInstallationOptions().find(
      (candidate) => candidate.mode === installMode,
    );
    return option ? option.label : null;
  }

  function buildInstallationPlan_(
    provider,
    surplus,
    actionLabel = "Instalación",
    installMode,
  ) {
    const installModeLabel = getInstallModeLabel_(installMode);
    const lines = [
      `Modo: ${actionLabel}`,
      installModeLabel ? `Tipo de instalación: ${installModeLabel}` : null,
      provider
        ? `Proveedor: ${provider.label}`
        : "Proveedor: ninguno (se configurará más adelante desde «Conectar proveedor»)",
      provider ? `URL: ${provider.defaultBaseUrl}` : null,
      "",
      "Se crearan o reconciliaran las hojas del sistema, se aplicaran cabeceras, formatos, formulas, visibilidad y protecciones.",
      "Las hojas externas se conservaran intactas.",
      surplus.length
        ? `Hojas gestionadas sobrantes detectadas: ${surplus.join(", ")}.`
        : "No hay hojas gestionadas sobrantes.",
    ];
    return lines.filter((line) => line !== null).join("\n");
  }

  function findSurplusSheets_() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const managedNames = SystemCatalog.getManagedNames();
    return ss
      .getSheets()
      .map((sheet) => sheet.getName())
      .filter(
        (name) =>
          name.startsWith(CONFIG.sheetPrefix) && !managedNames.includes(name),
      );
  }

  function deleteSurplusSheets_(names) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let placeholderId = null;
    try {
      const placeholder =
        ss.getSheetByName(
          SystemCatalog.getSheetName(SystemCatalog.SHEET_KEYS.DASHBOARD),
        ) || ss.getSheets()[0];
      if (placeholder) placeholderId = placeholder.getSheetId();
    } catch (e) {}

    names.forEach((name) => {
      try {
        const sheet = ss.getSheetByName(name);
        if (
          sheet &&
          (placeholderId == null || sheet.getSheetId() !== placeholderId) &&
          ss.getSheets().length > 1
        ) {
          ss.deleteSheet(sheet);
        }
      } catch (err) {
        console.warn(`No se pudo eliminar la hoja sobrante ${name}:`, err);
      }
    });
  }

  function populateSystem() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const configDef = SystemDefinitions.getSystemSheetByKey("config");
    VisualCompiler.ensureSystemSheet(configDef, ss, {
      forceReconcile: true,
      seedConfig: true,
    });
  }

  function applySheetPolicy() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const states = getManagedSheetStates_(ss.getId());
    const requests = [];

    SystemDefinitions.getSystemSheetDefinitions().forEach((definition) => {
      const state = states[definition.name];
      if (!state) return;

      requests.push({
        updateSheetProperties: {
          properties: { sheetId: state.sheetId, hidden: !definition.visible },
          fields: "hidden",
        },
      });

      if (definition.protected && !state.hasSystemProtection) {
        requests.push({
          addProtectedRange: {
            protectedRange: {
              range: { sheetId: state.sheetId },
              description: CONFIG.protectionSignature,
              warningOnly: true,
            },
          },
        });
      }
    });

    if (requests.length > 0) {
      try {
        Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
      } catch (err) {
        console.warn("Aviso en applySheetPolicy batchUpdate:", err);
      }
    }
  }

  function removeProtections() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const spreadsheetId = ss.getId();

    // 1. Vía API REST (Ultra-rápida y atómica en 1 solo viaje de red)
    try {
      if (typeof Sheets !== "undefined" && Sheets.Spreadsheets) {
        const response = Sheets.Spreadsheets.get(spreadsheetId, {
          fields: "sheets(protectedRanges)",
        });
        const requests = [];
        (response.sheets || []).forEach((sheet) => {
          (sheet.protectedRanges || []).forEach((protection) => {
            if (
              protection.description === CONFIG.protectionSignature &&
              protection.protectedRangeId != null
            ) {
              requests.push({
                deleteProtectedRange: {
                  protectedRangeId: protection.protectedRangeId,
                },
              });
            }
          });
        });

        if (requests.length > 0) {
          Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheetId);
          return;
        }
      }
    } catch (e) {
      console.warn(
        "Fallo al eliminar protecciones vía Sheets API, recurriendo a SpreadsheetApp:",
        e,
      );
    }

    // 2. Fallback a SpreadsheetApp si la API avanzada no está disponible
    try {
      ss.getSheets().forEach((sheet) => {
        try {
          sheet
            .getProtections(SpreadsheetApp.ProtectionType.SHEET)
            .filter(
              (protection) =>
                protection.getDescription() === CONFIG.protectionSignature,
            )
            .forEach((protection) => {
              try {
                protection.remove();
              } catch (ignored) {}
            });

          sheet
            .getProtections(SpreadsheetApp.ProtectionType.RANGE)
            .filter(
              (protection) =>
                protection.getDescription() === CONFIG.protectionSignature,
            )
            .forEach((protection) => {
              try {
                protection.remove();
              } catch (ignored) {}
            });
        } catch (ignored) {}
      });
    } catch (ignored) {}

    SpreadsheetApp.flush();
  }

  function getManagedSheetStates_(spreadsheetId) {
    const response = Sheets.Spreadsheets.get(spreadsheetId, {
      fields: "sheets(properties(sheetId,title,hidden),protectedRanges)",
    });

    return (response.sheets || []).reduce((states, sheet) => {
      const properties = sheet.properties || {};
      const protections = sheet.protectedRanges || [];
      const systemProtectionIds = protections
        .filter(
          (protection) => protection.description === CONFIG.protectionSignature,
        )
        .map((protection) => protection.protectedRangeId)
        .filter((protectedRangeId) => protectedRangeId != null);

      states[properties.title] = {
        sheetId: properties.sheetId,
        hidden: properties.hidden === true,
        hasSystemProtection: systemProtectionIds.length > 0,
        systemProtectionIds,
      };
      return states;
    }, {});
  }

  function performReconfiguration(explicitOption) {
    const selectProvider =
      typeof uiSelectProvider !== "undefined" ? uiSelectProvider : () => null;
    const confirm = typeof uiConfirm !== "undefined" ? uiConfirm : () => true;
    const showInfo = typeof uiShowInfo !== "undefined" ? uiShowInfo : () => {};

    // ------------------------------------------------------------------------
    // COMPUERTA 0: Selección del usuario y normalización
    // ------------------------------------------------------------------------
    const chosenRaw = explicitOption || selectProvider();
    if (!chosenRaw) return false;

    let option = null;
    if (typeof chosenRaw === "string") {
      if (chosenRaw === "CLEAN") {
        option = {
          id: "CLEAN",
          label: "Sistema vacío",
          description: "Desconecta el proveedor y vacía los datos importados.",
          source: "builtin",
          requiresLicense: false,
          seedSampleData: false,
          provider: null,
        };
      } else if (
        typeof ProviderGateway !== "undefined" &&
        typeof ProviderGateway.getProvider === "function" &&
        ProviderGateway.hasProvider(chosenRaw)
      ) {
        const prov = ProviderGateway.getProvider(chosenRaw);
        option = {
          id: prov.id,
          label: prov.label,
          source: "registry",
          requiresLicense: false,
          seedSampleData: false,
          provider: prov,
        };
      } else {
        option = { id: chosenRaw, label: chosenRaw, source: "registry" };
      }
    } else {
      option = chosenRaw;
    }

    if (!option || !option.id) return false;

    const previousProvider = getActiveProviderOrNull_();

    // ------------------------------------------------------------------------
    // COMPUERTA 1: Idempotencia (Proveedor ya activo)
    // ------------------------------------------------------------------------
    if (previousProvider && previousProvider.id === option.id) {
      let ui = null;
      try {
        ui = SpreadsheetApp.getUi();
      } catch (e) {}

      if (ui) {
        const resp = ui.alert(
          "Proveedor ya activo",
          `«${option.label || previousProvider.label}» ya es el proveedor de datos configurado actualmente en este Dashboard.\n\n` +
            `• Para descargar los datos más recientes ahora, pulsa SÍ.\n` +
            `• Para modificar tu API Key o credenciales, pulsa NO.\n` +
            `• Para salir sin cambios, pulsa CANCELAR.`,
          ui.ButtonSet.YES_NO_CANCEL,
        );
        if (resp === ui.Button.YES) {
          return typeof UiActions !== "undefined" &&
            typeof UiActions.syncProvider === "function"
            ? UiActions.syncProvider()
            : typeof uiSyncProvider !== "undefined"
              ? uiSyncProvider()
              : false;
        } else if (resp === ui.Button.NO) {
          return typeof UiActions !== "undefined" &&
            typeof UiActions.configureApiKey === "function"
            ? UiActions.configureApiKey()
            : typeof uiConfigureApiKey !== "undefined"
              ? uiConfigureApiKey()
              : false;
        }
      }
      return false;
    }

    // ------------------------------------------------------------------------
    // COMPUERTA 2: Ruta limpia / "Sistema Vacío" (Operación 100% offline)
    // ------------------------------------------------------------------------
    if (option.id === "CLEAN") {
      const cleanTitle = "Desconectar proveedor";
      const cleanMsg =
        "Se desconectará el proveedor actual" +
        (previousProvider ? ` (${previousProvider.label})` : "") +
        " y se vaciarán las 4 tablas de facturación (Ventas, Compras, Gastos y Abonos) para que puedas gestionarlas manualmente.\n\n" +
        "Tus cuentas bancarias, gastos fijos y ajustes se conservarán intactos.\n\n¿Continuar?";

      if (!confirm(cleanTitle, cleanMsg)) return false;

      const t0 = Date.now();
      if (previousProvider) {
        SystemProperties.remove([
          previousProvider.apiKeyProperty,
          previousProvider.baseUrlProperty,
          CONFIG.storageKeys.activeProvider,
        ]);
      } else {
        SystemProperties.remove([CONFIG.storageKeys.activeProvider]);
      }
      SystemProperties.set({
        [CONFIG.storageKeys.installationMode]: "CLEAN",
      });

      Core.clearManagedData({ lock: false, reprotect: false });
      refreshConfigSheet_();
      if (
        typeof CashflowMatrix !== "undefined" &&
        typeof CashflowMatrix.build === "function"
      ) {
        CashflowMatrix.build(SpreadsheetApp.getActiveSpreadsheet());
      }
      applySheetPolicy();
      DashboardCore.refreshDashboard();

      if (
        typeof MenuBuilder !== "undefined" &&
        typeof MenuBuilder.build === "function"
      ) {
        MenuBuilder.build();
      }

      const t1 = Date.now();
      Storage.log(
        "OK",
        "Desconexión de proveedor",
        0,
        t1 - t0,
        "Sistema configurado en modo manual (CLEAN). Datos importados vaciados.",
      );

      showInfo(
        "✅ Modo manual activado",
        "Se ha desconectado el proveedor. Ahora puedes introducir tus datos directamente en las hojas de facturación.",
      );
      return true;
    }

    // ------------------------------------------------------------------------
    // COMPUERTA 3: Inyección de módulo fallback y Licencia Comercial
    // ------------------------------------------------------------------------
    if (option.source === "fallback" || !ProviderGateway.adapters[option.id]) {
      if (
        typeof UiActions !== "undefined" &&
        typeof UiActions.installExternalModule === "function"
      ) {
        const installed = UiActions.installExternalModule();
        if (!installed) return false;
      } else {
        throw new Error(
          `El módulo ${option.id} requiere instalación y no está disponible UiActions.installExternalModule.`,
        );
      }
    }

    const provider = ProviderGateway.adapters[option.id];
    if (!provider) {
      throw new Error(
        UiText.format(UiText.errors.unknownProvider, { provider: option.id }),
      );
    }

    const mockId =
      (typeof MockProvider !== "undefined" && MockProvider.id) ||
      (typeof ProviderGateway !== "undefined" &&
        ProviderGateway.DEFAULT_PROVIDER_ID) ||
      "MOCK_ERP";

    if (
      provider.id !== mockId &&
      typeof ProviderGateway.isProviderUnlocked === "function"
    ) {
      if (!ProviderGateway.isProviderUnlocked(provider.id)) {
        if (
          typeof UiActions !== "undefined" &&
          typeof UiActions.installExternalModule === "function"
        ) {
          const unlocked = UiActions.installExternalModule();
          if (!unlocked || !ProviderGateway.isProviderUnlocked(provider.id)) {
            return false;
          }
        } else {
          showInfo(
            "Licencia requerida",
            `Se requiere una licencia activa para conectar con ${provider.label}. Adquiérela en https://www.serveix.me`,
          );
          return false;
        }
      }
    }

    // ------------------------------------------------------------------------
    // COMPUERTA 4: Guardián Legal (Aviso de Responsabilidad de la API)
    // ------------------------------------------------------------------------
    if (
      typeof UiActions !== "undefined" &&
      typeof UiActions.ensureApiDisclaimerAccepted === "function"
    ) {
      if (!UiActions.ensureApiDisclaimerAccepted(provider)) {
        return false;
      }
    }

    // ------------------------------------------------------------------------
    // COMPUERTA 5: Credenciales y Test de Conexión de Red (Ping ligero)
    // ------------------------------------------------------------------------
    let forcePrompt = false;
    const existingApiKey = SystemProperties.get(provider.apiKeyProperty);
    if (existingApiKey && provider.id !== mockId) {
      let ui = null;
      try {
        ui = SpreadsheetApp.getUi();
      } catch (e) {}

      if (ui) {
        const masked = ProviderGateway.maskApiKey(existingApiKey);
        const resp = ui.alert(
          "Credenciales guardadas",
          `Se ha detectado una API Key configurada para ${provider.label} (${masked}).\n\n` +
            `• Pulsa SÍ para usar la API Key guardada.\n` +
            `• Pulsa NO para introducir una clave nueva.\n` +
            `• Pulsa CANCELAR para salir sin cambios.`,
          ui.ButtonSet.YES_NO_CANCEL,
        );
        if (resp === ui.Button.CANCEL) return false;
        if (resp === ui.Button.NO) forcePrompt = true;
      }
    }

    let credentials = null;
    try {
      credentials = ProviderGateway.getCredentials(provider, {
        persist: false,
        forcePrompt: forcePrompt,
      });
    } catch (credErr) {
      showInfo(
        "Error de conexión",
        `No se pudo conectar con ${provider.label}:\n\n${credErr.message}\n\nLos datos anteriores permanecen intactos.`,
      );
      return false;
    }

    if (!credentials) return false;

    // ------------------------------------------------------------------------
    // COMPUERTA 6 & 7: Confirmación, Pre-flight Data Fetch y Transacción Atómica
    // ------------------------------------------------------------------------
    const reconfigureTitle = previousProvider
      ? "Cambiar proveedor"
      : "Conectar proveedor";
    const reconfigureImpact = previousProvider
      ? `Se descargarán los datos de ${provider.label} y se sustituirán las tablas importadas (Ventas, Compras, Gastos y Abonos).\n\nTus hojas manuales (Bancos, Gastos Fijos, etc.) se mantendrán intactas.`
      : `El sistema se conectará a ${provider.label} y descargará los registros en tu Dashboard.`;

    if (
      !confirm(
        reconfigureTitle,
        `${reconfigureImpact}\n\n¿Continuar con la descarga y conexión?`,
      )
    ) {
      return false;
    }

    const t0 = Date.now();
    let syncResult = null;

    try {
      // runSynchronizedSync ejecuta la descarga (pre-flight fetch), valida el esquema,
      // toma snapshot de seguridad, reemplaza las hojas y refresca el Dashboard.
      // Si falla la descarga o la escritura, realiza rollback automático manteniendo datos previos.
      syncResult = SyncGateway.runSynchronizedSync(provider, credentials);
    } catch (syncErr) {
      showInfo(
        "Error en la sincronización",
        `No se pudieron descargar los datos de ${provider.label}:\n\n${syncErr.message}\n\nOperación cancelada. El Dashboard y tus datos anteriores están 100% intactos.`,
      );
      return false;
    }

    // SOLO TRAS ÉXITO EN LA SINCRONIZACIÓN SE PERSISTE EL CAMBIO DE PROVEEDOR
    if (previousProvider && previousProvider.id !== provider.id) {
      SystemProperties.remove([
        previousProvider.apiKeyProperty,
        previousProvider.baseUrlProperty,
      ]);
    }
    SystemProperties.set({
      [CONFIG.storageKeys.activeProvider]: provider.id,
      [CONFIG.storageKeys.installationMode]: `PROVIDER:${provider.id}`,
    });
    ProviderGateway.persistCredentials(provider, credentials);

    refreshConfigSheet_();
    applySheetPolicy();

    if (
      typeof MenuBuilder !== "undefined" &&
      typeof MenuBuilder.build === "function"
    ) {
      MenuBuilder.build();
    }

    const t1 = Date.now();
    const totalRecords = (syncResult && syncResult.totalRecords) || 0;
    Storage.log(
      "OK",
      "Cambio de proveedor",
      totalRecords,
      t1 - t0,
      `Cambiado y sincronizado con éxito a ${provider.label}. ${totalRecords} registros importados.`,
    );

    showInfo(
      UiText.dialogs.reconfigureDoneTitle,
      UiText.format(UiText.dialogs.reconfigureDoneMessage, {
        provider: provider.label,
      }) + `\n\nSe han sincronizado ${totalRecords} registros con éxito.`,
    );
    return true;
  }

  function refreshConfigSheet_() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const configSheetName = SystemCatalog.getSheetName(
      SystemCatalog.SHEET_KEYS.CONFIG,
    );
    const configSheet = ss.getSheetByName(configSheetName);
    if (!configSheet) return;

    const template = BodyTemplates.getTemplate(
      SystemDefinitions.getSystemSheetByKey("config").bodyTemplate,
    );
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

    SystemDefinitions.getSystemSheetDefinitions().forEach((definition) => {
      const sheet = ss.getSheetByName(definition.name);
      if (!sheet) return;

      const maxRows = sheet.getMaxRows();
      const maxColumns = sheet.getMaxColumns();

      // Estas operaciones eliminan únicamente presentación; nunca valores,
      // fórmulas ni notas. Las validaciones se reconstruyen para eliminar selectores obsoletos
      // cuando una hoja cambia de estructura.
      sheet.getRange(1, 1, maxRows, maxColumns).clearFormat();
      sheet.getRange(1, 1, maxRows, maxColumns).clearDataValidations();
      sheet.getBandings().forEach((banding) => banding.remove());
      sheet.setConditionalFormatRules([]);

      const metadata = {
        sheetId: sheet.getSheetId(),
        index: sheet.getIndex() - 1,
        maxRows,
        maxColumns,
        hidden: sheet.isSheetHidden(),
        hasFilter: Boolean(sheet.getFilter()),
        hasSystemProtection: sheet
          .getProtections(SpreadsheetApp.ProtectionType.SHEET)
          .some(
            (protection) =>
              protection.getDescription() === CONFIG.protectionSignature,
          ),
      };

      requests.push(
        ...VisualCompiler.buildConfiguredSheet(sheet, definition, {
          created: false,
          formatOnly: true,
          metadata,
        }),
      );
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
      "Formatos restaurados sin modificar datos ni fórmulas de las hojas de entrada.",
    );
    return true;
  }

  function uninstallSystem(options) {
    const startedAt = Date.now();
    const settings = options || {};
    const preserveLicense = settings.preserveLicense !== false; // Conservar por defecto para no perder compras de 10€
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Eliminar primero todas las protecciones del sistema para evitar advertencias de edición
    removeProtections();

    // 2. Limpieza de rangos con nombre del sistema para evitar referencias #REF! huérfanas
    try {
      const systemMetricIds = new Set(
        typeof Engine !== "undefined" && Engine.metrics
          ? Engine.metrics.map((m) => m.id)
          : [],
      );
      const namedRanges = ss.getNamedRanges();
      namedRanges.forEach((nr) => {
        const name = nr.getName();
        if (
          name.startsWith("CFG_") ||
          name.startsWith(CONFIG.namedRangeNamespace || "SYS_") ||
          name.startsWith("CALC_") ||
          name.startsWith("ULTIMA_SYNC_") ||
          systemMetricIds.has(name)
        ) {
          nr.remove();
        }
      });
    } catch (e) {
      console.warn("Aviso al limpiar rangos con nombre en desinstalación:", e);
    }

    // 3. Identificar hojas a destruir
    const managedNames = SystemCatalog.getManagedNames();
    const logSheetName = SystemCatalog.getSheetName(
      SystemCatalog.SHEET_KEYS.LOG,
    );
    const namesToDelete = managedNames.filter((name) => name !== logSheetName);

    // 4. Salvaguardar que el libro conserve al menos una hoja visible antes de borrar
    Core.preventEmptySpreadsheet(namesToDelete);

    // 5. Destrucción de hojas del sistema
    Core.deleteSheetsByName(namesToDelete);

    // Limpieza total de estado sin depender de getProvider():
    // credenciales de TODOS los proveedores registrados, marcas de instalación y contraseña de superadmin.
    const propertiesToRemove = [
      CONFIG.storageKeys.activeProvider,
      CONFIG.storageKeys.installationMode,
      Security.settings.superadminPasswordProperty,
    ];
    Object.keys(ProviderGateway.adapters).forEach((adapterId) => {
      const adapter = ProviderGateway.adapters[adapterId];
      if (adapter) {
        propertiesToRemove.push(
          adapter.apiKeyProperty,
          adapter.baseUrlProperty,
        );
        if (!preserveLicense) {
          if (adapter.licenseProperty)
            propertiesToRemove.push(adapter.licenseProperty);
          if (adapter.unlockedFlagProperty)
            propertiesToRemove.push(adapter.unlockedFlagProperty);
        }
      }
    });
    SystemProperties.remove(propertiesToRemove);

    Core.invalidateSheetCache();

    Storage.log(
      "OK",
      "Desinstalación del sistema",
      0,
      Date.now() - startedAt,
      preserveLicense
        ? "Sistema eliminado (Licencia comercial preservada)."
        : "Sistema y licencias eliminados por completo.",
    );
    return true;
  }

  return Object.freeze({
    performInstallation,
    performReconfiguration,
    uninstallSystem,
    resetFormats,
    removeProtections,
    applySheetPolicy,
    populateSystem,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.Installation = Installation;
}
