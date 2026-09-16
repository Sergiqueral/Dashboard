/**
 * ============================================================================
 * 31_ProviderGateway.js
 * Proyecto: Dashboard Financiero Agnóstico
 * Nivel: Adaptadores (Infraestructura / Gateway)
 * Responsabilidad: Gateway común agnóstico de selección, registro dinámico y
 * validación de proveedores ERP (Plugin Pattern). Desacoplado al 100%.
 * ============================================================================
 */

const ProviderGateway = (function () {
  /**
   * Obtiene dinámicamente el identificador del proveedor Mock (evita strings hardcodeados).
   * @returns {string}
   */
  function getMockProviderId_() {
    return (
      (typeof MockProvider !== "undefined" && MockProvider.id) || "MOCK_ERP"
    );
  }

  // Registro extensible de adaptadores (Memoria y Dinámicos)
  const _registry = {};
  let _dynamicModulesLoaded = false;

  /**
   * Valida estrictamente que un adaptador cumpla el contrato de proveedor ERP.
   * @param {Object} provider
   */
  function validateProviderAdapter_(provider) {
    if (!provider || typeof provider !== "object") {
      throw new Error("El adaptador del proveedor es nulo o inválido.");
    }

    if (typeof provider.id !== "string" || provider.id.trim() === "") {
      throw new Error(
        "Contrato de Proveedor roto: Falta la propiedad obligatoria 'id'.",
      );
    }
    if (typeof provider.label !== "string" || provider.label.trim() === "") {
      throw new Error(
        `Contrato de Proveedor roto [${provider.id}]: Falta la propiedad obligatoria 'label'.`,
      );
    }
    if (
      typeof provider.apiKeyProperty !== "string" ||
      provider.apiKeyProperty.trim() === ""
    ) {
      throw new Error(
        `Contrato de Proveedor roto [${provider.label}]: Falta 'apiKeyProperty'.`,
      );
    }
    if (
      typeof provider.baseUrlProperty !== "string" ||
      provider.baseUrlProperty.trim() === ""
    ) {
      throw new Error(
        `Contrato de Proveedor roto [${provider.label}]: Falta 'baseUrlProperty'.`,
      );
    }
    if (typeof provider.testConnection !== "function") {
      throw new Error(
        `Contrato de Proveedor roto [${provider.label}]: No implementa 'testConnection()'.`,
      );
    }
    if (typeof provider.fetchData !== "function") {
      throw new Error(
        `Contrato de Proveedor roto [${provider.label}]: No implementa 'fetchData()'.`,
      );
    }

    return true;
  }

  /**
   * Registra manualmente un adaptador de proveedor en el Gateway.
   * Permite que cualquier conector externo se auto-registre al ser cargado.
   *
   * @param {Object} adapter Adaptador que cumple el contrato.
   * @return {Object} El adaptador registrado.
   */
  function registerProvider(adapter) {
    if (!adapter) return null;
    validateProviderAdapter_(adapter);
    _registry[adapter.id] = adapter;
    return adapter;
  }

  /**
   * Auto-descubre adaptadores disponibles en el contexto global sin conocer sus nombres de antemano.
   */
  function discoverAdapters_() {
    // 1. MockProvider por defecto si existe en el entorno
    if (typeof MockProvider !== "undefined" && !_registry[MockProvider.id]) {
      _registry[MockProvider.id] = MockProvider;
    }

    // 2. Escaneo agnóstico de variables globales con patrón *Provider
    if (typeof globalThis !== "undefined") {
      for (const key of Object.getOwnPropertyNames(globalThis)) {
        if (key.endsWith("Provider") && key !== "MockProvider") {
          try {
            const candidate = globalThis[key];
            if (
              candidate &&
              candidate.id &&
              typeof candidate.fetchData === "function"
            ) {
              if (!_registry[candidate.id]) {
                _registry[candidate.id] = candidate;
              }
            }
          } catch (e) {
            // Ignorar variables no accesibles
          }
        }
      }
    }
  }

  /**
   * Carga dinámica de módulos persistidos en Script Properties.
   */
  function loadDynamicModules_() {
    if (_dynamicModulesLoaded) return;
    try {
      const propGet =
        typeof SystemProperties !== "undefined"
          ? SystemProperties.get
          : getSysProperty;
      if (
        typeof PropertiesService !== "undefined" &&
        PropertiesService.getScriptProperties
      ) {
        const props = PropertiesService.getScriptProperties().getProperties();
        for (const key in props) {
          if (key.startsWith("DYNAMIC_MODULE_")) {
            const moduleId = key.replace("DYNAMIC_MODULE_", "");
            let code = props[key];
            if (
              typeof DynamicModulesFallback !== "undefined" &&
              DynamicModulesFallback.hasModule(moduleId)
            ) {
              const freshCode = DynamicModulesFallback.getModuleCode(moduleId);
              if (freshCode) {
                code = freshCode;
                try {
                  PropertiesService.getScriptProperties().setProperty(
                    key,
                    freshCode,
                  );
                } catch (_) {}
              }
            }
            if (code && typeof code === "string" && code.trim() !== "") {
              try {
                const loader = new Function(code);
                loader();
              } catch (err) {
                console.warn(
                  `Error al instanciar módulo dinámico ${moduleId}:`,
                  err.message,
                );
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn("Aviso al cargar módulos dinámicos:", err.message);
    }
    _dynamicModulesLoaded = true;
  }

  /**
   * Resuelve un adaptador por su ID (ej. "MOCK_ERP", o cualquier conector instalado).
   */
  function resolveAdapter(name) {
    if (!name) return null;
    discoverAdapters_();
    loadDynamicModules_();
    return _registry[name] || null;
  }

  /**
   * Registra e inyecta dinámicamente el código de un módulo externo.
   */
  function registerDynamicModule(moduleId, code) {
    if (!moduleId || !code || typeof code !== "string" || code.trim() === "") {
      throw new Error("Código de módulo externo vacío o inválido.");
    }

    const loader = new Function(code);
    loader();
    discoverAdapters_();

    const adapter = _registry[moduleId];
    if (!adapter) {
      throw new Error(
        `El módulo ${moduleId} no registró un adaptador válido en ProviderGateway.`,
      );
    }

    validateProviderAdapter_(adapter);

    const propSet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.set
        : setSysProperties;
    propSet({ ["DYNAMIC_MODULE_" + moduleId]: code });
    _dynamicModulesLoaded = true;

    return adapter;
  }

  /**
   * Desinstala un módulo dinámico del sistema.
   */
  function removeDynamicModule(moduleId) {
    delete _registry[moduleId];
    const propDelete =
      typeof SystemProperties !== "undefined" ? SystemProperties.delete : null;
    if (propDelete) propDelete("DYNAMIC_MODULE_" + moduleId);
    _dynamicModulesLoaded = false;
  }

  /**
   * Comprueba si un proveedor específico está disponible y cargado.
   */
  function hasProvider(providerId) {
    return Boolean(resolveAdapter(providerId));
  }

  /**
   * Devuelve la lista de módulos/proveedores reales instalados en el sistema (excluyendo MOCK_ERP).
   * Responde a: «¿Cuántos módulos hay en el sistema?»
   *
   * @return {Array<Object>}
   */
  function getInstalledProviders() {
    discoverAdapters_();
    loadDynamicModules_();
    const mockId = getMockProviderId_();
    return Object.values(_registry).filter((p) => p && p.id && p.id !== mockId);
  }

  /**
   * Devuelve todos los adaptadores registrados (incluido MOCK_ERP si está activo).
   */
  function getProviders() {
    discoverAdapters_();
    loadDynamicModules_();
    return Object.values(_registry)
      .filter((p) => p !== null)
      .map((p) => {
        validateProviderAdapter_(p);
        return p;
      });
  }

  /**
   * Genera las opciones de instalación según los módulos detectados en el sistema.
   */
  function getInstallationOptions() {
    return getProviders()
      .map((provider) => {
        const installation = provider.installation || {};
        return Object.freeze({
          mode: `PROVIDER:${provider.id}`,
          providerId: provider.id,
          label: installation.label || `Sincronizar con ${provider.label}`,
          description:
            installation.description ||
            "Conecta tu cuenta y descarga tus datos reales.",
          seedSampleData: installation.seedSampleData === true,
        });
      })
      .sort(
        (left, right) =>
          Number(right.seedSampleData) - Number(left.seedSampleData),
      );
  }

  /**
   * Resuelve el proveedor actualmente activo en el sistema.
   * Si no hay ninguno configurado, y hay un único módulo instalado, lo sugiere o utiliza.
   *
   * @return {Object|null}
   */
  function getActiveProvider() {
    discoverAdapters_();
    loadDynamicModules_();

    const propGet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get
        : getSysProperty;
    const configuredId = propGet(CONFIG.storageKeys.activeProvider);

    if (configuredId && _registry[configuredId]) {
      return _registry[configuredId];
    }

    const installed = getInstalledProviders();
    if (installed.length === 1) {
      return installed[0];
    }

    const mockId = getMockProviderId_();
    if (configuredId === mockId && _registry[mockId]) {
      return _registry[mockId];
    }

    return null;
  }

  /**
   * Resuelve el proveedor activo o lanza error si se requiere estrictamente uno.
   */
  function getProvider() {
    const active = getActiveProvider();
    if (!active) {
      const propGet =
        typeof SystemProperties !== "undefined"
          ? SystemProperties.get
          : getSysProperty;
      const configuredId =
        propGet(CONFIG.storageKeys.activeProvider) || DEFAULT_PROVIDER_ID;
      const prov = resolveAdapter(configuredId);
      if (prov) return prov;

      const errorMsg =
        typeof UiText !== "undefined"
          ? UiText.format(UiText.errors.unknownProvider, {
              provider: configuredId,
            })
          : `Proveedor no registrado o no disponible: ${configuredId}`;
      throw new Error(errorMsg);
    }
    return active;
  }

  /**
   * Obtiene credenciales usando metadatos del adaptador activo.
   */
  function getProviderCredentials(provider, options) {
    const propGet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get
        : getSysProperty;

    let apiKey =
      options && options.forcePrompt ? "" : propGet(provider.apiKeyProperty);
    let baseUrl = propGet(
      provider.baseUrlProperty,
      provider.defaultBaseUrl || "",
    );

    if (!apiKey && !(options && options.forcePrompt)) {
      if (provider.installation && provider.installation.credentials) {
        apiKey = provider.installation.credentials.apiKey || "";
        if (!baseUrl) {
          baseUrl =
            provider.installation.credentials.baseUrl ||
            provider.defaultBaseUrl ||
            "";
        }
      }
    }

    if (!apiKey) {
      let ui = null;
      try {
        ui = SpreadsheetApp.getUi();
      } catch (error) {
        // Entorno no interactivo
      }

      if (!ui)
        throw new Error(
          "No hay credenciales configuradas para el proveedor activo y no hay interfaz para pedirlas.",
        );

      const title =
        typeof UiText !== "undefined" ? UiText.dialogs.apiKeyTitle : "API KEY";
      const promptTxt =
        typeof UiText !== "undefined"
          ? UiText.dialogs.apiKeyPrompt
          : "Credenciales";

      const response = ui.prompt(
        `${title}: ${provider.label}`,
        promptTxt,
        ui.ButtonSet.OK_CANCEL,
      );

      if (response.getSelectedButton() !== ui.Button.OK) return null;

      apiKey = response.getResponseText().trim();
      const emptyError =
        typeof UiText !== "undefined"
          ? UiText.errors.apiKeyEmpty
          : "La API Key no puede estar vacía.";
      if (!apiKey) throw new Error(emptyError);
    }

    const credentials = { apiKey, baseUrl: baseUrl.replace(/\/$/, "") };
    provider.testConnection(credentials);

    if (!options || options.persist !== false)
      persistCredentials(provider, credentials);

    return credentials;
  }

  /**
   * Persiste de forma segura las credenciales introducidas.
   */
  function persistCredentials(provider, credentials) {
    const propSet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.set
        : setSysProperties;
    propSet({
      [provider.apiKeyProperty]: credentials.apiKey,
      [provider.baseUrlProperty]: credentials.baseUrl,
    });
    return credentials;
  }

  // Claves de licencia de prueba / atajo para desarrollo y testing
  const TEST_LICENSE_KEYS = Object.freeze(["STEL-0000-0000-0000"]);

  /**
   * Comprueba si una clave dada corresponde a un atajo de licencia de test válido.
   *
   * @param {string} key
   * @return {boolean}
   */
  function isTestLicenseKey(key) {
    if (!key || typeof key !== "string") return false;
    const clean = key.trim().toUpperCase();
    return TEST_LICENSE_KEYS.indexOf(clean) !== -1;
  }

  /**
   * Comprueba si un proveedor está desbloqueado por licencia comercial.
   */
  function isProviderUnlocked(providerId) {
    if (!providerId || providerId === getMockProviderId_()) return true;
    const provider = resolveAdapter(providerId);

    const propGet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get
        : getSysProperty;
    const licenseProp = provider
      ? provider.licenseProperty || `${providerId}_LICENSE_KEY`
      : `${providerId}_LICENSE_KEY`;
    const savedKey = propGet(licenseProp);

    if (isTestLicenseKey(savedKey)) return true;
    if (!provider) return false;

    const unlockedKey =
      provider.unlockedFlagProperty || `${providerId}_UNLOCKED`;
    return propGet(unlockedKey) === "true";
  }

  /**
   * Registra y desbloquea la licencia de un proveedor.
   */
  function unlockProvider(providerId, licenseKey) {
    const provider = resolveAdapter(providerId);
    const propSet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.set
        : setSysProperties;

    const licenseProp = provider
      ? provider.licenseProperty
      : `${providerId}_LICENSE_KEY`;
    const unlockedProp = provider
      ? provider.unlockedFlagProperty
      : `${providerId}_UNLOCKED`;

    propSet({
      [licenseProp]: licenseKey,
      [unlockedProp]: "true",
      [CONFIG.storageKeys.activeProvider]: providerId,
    });
    return true;
  }

  /**
   * Enmascara una clave API para visualización segura.
   */
  function maskApiKey(apiKey) {
    if (!apiKey || typeof apiKey !== "string" || apiKey.trim() === "")
      return "(No configurada)";
    const clean = apiKey.trim();
    if (clean.length <= 4) return "••••";
    return "•".repeat(Math.min(clean.length - 4, 12)) + clean.slice(-4);
  }

  /**
   * Consulta el estado de las credenciales de un proveedor.
   */
  function getActiveCredentialsState(provider) {
    if (!provider)
      return { configured: false, maskedKey: "(Sin proveedor)", apiKey: "" };
    const propGet =
      typeof SystemProperties !== "undefined"
        ? SystemProperties.get
        : getSysProperty;
    const apiKey = propGet(provider.apiKeyProperty) || "";
    return {
      configured: Boolean(apiKey && apiKey.trim() !== ""),
      apiKey,
      maskedKey: maskApiKey(apiKey),
      baseUrl: propGet(provider.baseUrlProperty, provider.defaultBaseUrl || ""),
    };
  }

  /**
   * Obtiene el manifiesto del proveedor consultando a su adaptador.
   */
  function getProviderManifest(providerId) {
    const adapter = resolveAdapter(providerId);
    if (adapter && typeof adapter.getManifest === "function") {
      return adapter.getManifest();
    }
    return adapter ? adapter.commercial || null : null;
  }

  /**
   * Devuelve los metadatos comerciales y legales de un proveedor.
   */
  function getCommercialInfo(providerId) {
    const manifest = getProviderManifest(providerId);
    if (!manifest) return null;
    return manifest.commercial || manifest;
  }

  /**
   * Consulta qué datos importa un proveedor.
   * Responde a: «¿Qué datos debo importar de ellos?»
   */
  function getProviderCapabilities(providerId) {
    const adapter = resolveAdapter(providerId);
    if (!adapter) return null;
    if (
      typeof adapter.getManifest === "function" &&
      adapter.getManifest().capabilities
    ) {
      return adapter.getManifest().capabilities;
    }
    return (
      adapter.capabilities || {
        dataTypes: ["ventas", "compras", "cobros", "pagos", "vencimientos"],
        requiresApiKey: true,
      }
    );
  }

  /**
   * Devuelve todas las opciones de proveedor disponibles para cambio/conexión:
   * - Proveedores ya registrados en el gateway (incluido MOCK_ERP)
   * - Módulos empaquetados en DynamicModulesFallback aún no inyectados
   * Cada opción incluye metadatos enriquecidos para el selector de UI.
   *
   * @return {Array<Object>}
   */
  function getAllAvailableOptions() {
    discoverAdapters_();
    loadDynamicModules_();

    const options = [];

    // 1. Proveedores ya registrados (incluido MOCK_ERP)
    Object.values(_registry).forEach(function (p) {
      if (!p || !p.id) return;
      try {
        validateProviderAdapter_(p);
      } catch (err) {
        console.warn(
          "Adaptador de proveedor no compatible ignorado:",
          p.id,
          err && err.message,
        );
        return;
      }
      const inst = p.installation || {};
      options.push({
        id: p.id,
        label: inst.label || p.label,
        description: inst.description || "",
        source: "registry",
        requiresLicense:
          p.id !== getMockProviderId_() && !isProviderUnlocked(p.id),
        seedSampleData: inst.seedSampleData === true,
        provider: p,
      });
    });

    // 2. Módulos empaquetados en DynamicModulesFallback aún no registrados
    if (
      typeof DynamicModulesFallback !== "undefined" &&
      DynamicModulesFallback.hasModule
    ) {
      var KNOWN_FALLBACK_MODULES = [
        {
          id: "STEL_ORDER",
          label: "STEL Order",
          description:
            "Conecta tu cuenta y descarga tus datos reales (requiere licencia).",
        },
      ];
      KNOWN_FALLBACK_MODULES.forEach(function (mod) {
        if (_registry[mod.id]) return; // Ya registrado, se incluyó arriba
        if (!DynamicModulesFallback.hasModule(mod.id)) return;
        options.push({
          id: mod.id,
          label: mod.label,
          description: mod.description,
          source: "fallback",
          requiresLicense: true,
          seedSampleData: false,
          provider: null,
        });
      });
    }

    return options;
  }

  // Revelamos únicamente el contrato público agnóstico
  return Object.freeze({
    get adapters() {
      discoverAdapters_();
      loadDynamicModules_();
      return _registry;
    },
    registerProvider,
    getInstalledProviders,
    getActiveProvider,
    getProviders,
    getInstallationOptions,
    getProvider,
    getCredentials: getProviderCredentials,
    persistCredentials,
    isProviderUnlocked,
    unlockProvider,
    isTestLicenseKey,
    TEST_LICENSE_KEYS,
    maskApiKey,
    getActiveCredentialsState,
    hasProvider,
    registerDynamicModule,
    removeDynamicModule,
    loadDynamicModules: loadDynamicModules_,
    getProviderManifest,
    getCommercialInfo,
    getProviderCapabilities,
    getAllAvailableOptions,
    get DEFAULT_PROVIDER_ID() {
      return getMockProviderId_();
    },
    get MOCK_PROVIDER_ID() {
      return getMockProviderId_();
    },
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.ProviderGateway = ProviderGateway;
}
