/**
 * 31_ProviderGateway.js
 * Nivel: Adaptadores (Infraestructura / Gateway)
 * Responsabilidad: Gateway común de selección, validación y credenciales de proveedores.
 * Patrón: Namespace (IIFE) para aislar el registro y evitar la contaminación global.
 */

const ProviderGateway = (function () {
  const DEFAULT_PROVIDER_ID = "STEL_ORDER";

  // Resolutor de dependencias seguro para los adaptadores (Soporta versiones refactorizadas y antiguas)
  const resolveAdapter = (name) => {
    if (name === "STEL_ORDER") return typeof StelOrderProvider !== "undefined" ? StelOrderProvider : STEL_ORDER_PROVIDER;
    if (name === "MOCK_ERP") return typeof MockProvider !== "undefined" ? MockProvider : MOCK_PROVIDER;
    return null;
  };

  /** Registro extensible de proveedores registrados en el sistema. */
  // Usamos getters para evaluar perezosamente (lazy load) la dependencia cuando se necesite
  const PROVIDER_ADAPTERS = Object.freeze({
    get STEL_ORDER() { return resolveAdapter("STEL_ORDER"); },
    get MOCK_ERP() { return resolveAdapter("MOCK_ERP"); }
  });

  /** Devuelve todos los adaptadores registrados y valida su contrato. */
  function getProviders() {
    return Object.values(PROVIDER_ADAPTERS)
      .filter(provider => provider !== null)
      .map(provider => {
        validateProviderAdapter_(provider);
        return provider;
      });
  }

  /**
   * Genera las opciones instalables a partir del registro de proveedores.
   * Un adaptador nuevo aparece automáticamente en el instalador al registrarlo.
   */
  function getInstallationOptions() {
    return getProviders()
      .map(provider => {
        const installation = provider.installation || {};
        return Object.freeze({
          mode: `PROVIDER:${provider.id}`,
          providerId: provider.id,
          label: installation.label || `Sincronizar con ${provider.label}`,
          description: installation.description || "Conecta tu cuenta y descarga tus datos reales.",
          seedSampleData: installation.seedSampleData === true
        });
      })
      .sort((left, right) => Number(right.seedSampleData) - Number(left.seedSampleData));
  }

  /**
   * Resuelve el proveedor activo desde Script Properties o la configuración por defecto.
   * @return {Object} Adaptador registrado en PROVIDER_ADAPTERS.
   */
  function getProvider() {
    // Resolutor seguro hacia 04_SystemProperties.js
    const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;
    const configuredId = propGet(CONFIG.activeProviderProperty);
    const providerId = configuredId || DEFAULT_PROVIDER_ID;

    const provider = PROVIDER_ADAPTERS[providerId];
    if (!provider) {
      // Resolutor seguro hacia 06_UiText.js
      const errorMsg = typeof UiText !== "undefined"
        ? UiText.format(UiText.errors.unknownProvider, { provider: providerId })
        : `Proveedor no registrado: ${providerId}`;
      throw new Error(errorMsg);
    }

    validateProviderAdapter_(provider);
    return provider;
  }

  /**
   * Valida estrictamente que un proveedor cumpla con la Plantilla Estándar (El Contrato).
   * @param {Object} provider Adaptador registrado.
   * @throws {Error} Si falta alguna propiedad estática o método obligatorio.
   */
  function validateProviderAdapter_(provider) {
    if (!provider || typeof provider !== "object") {
      throw new Error("El adaptador del proveedor es nulo o inválido.");
    }

    // 1. Validación de propiedades estáticas (Necesarias para UI y Almacenamiento Seguro)
    if (typeof provider.id !== "string" || provider.id.trim() === "") throw new Error("Contrato de Proveedor roto: Falta la propiedad obligatoria 'id'.");
    if (typeof provider.label !== "string" || provider.label.trim() === "") throw new Error(`Contrato de Proveedor roto [${provider.id}]: Falta la propiedad obligatoria 'label'.`);
    if (typeof provider.apiKeyProperty !== "string" || provider.apiKeyProperty.trim() === "") throw new Error(`Contrato de Proveedor roto [${provider.label}]: Falta la propiedad obligatoria 'apiKeyProperty'.`);
    if (typeof provider.baseUrlProperty !== "string" || provider.baseUrlProperty.trim() === "") throw new Error(`Contrato de Proveedor roto [${provider.label}]: Falta la propiedad obligatoria 'baseUrlProperty'.`);

    // 2. Validación de métodos de la Capa Anticorrupción
    if (typeof provider.testConnection !== "function") throw new Error(`Contrato de Proveedor roto [${provider.label}]: No implementa la función 'testConnection()'.`);
    if (typeof provider.fetchData !== "function") throw new Error(`Contrato de Proveedor roto [${provider.label}]: No implementa la función 'fetchData()'.`);

    return true;
  }

  /**
   * Obtiene credenciales usando metadatos del adaptador activo.
   * @param {Object} provider Adaptador registrado.
   * @param {Object} options Opciones de persistencia.
   * @return {{apiKey: string, baseUrl: string}|null} Credenciales normalizadas, o null si el usuario cancela.
   */
  function getProviderCredentials(provider, options) {
    const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;

    let apiKey = options && options.forcePrompt ? "" : propGet(provider.apiKeyProperty);
    let baseUrl = propGet(provider.baseUrlProperty, provider.defaultBaseUrl);

    // Si no hay API Key guardada, debemos pedírsela al usuario
    if (!apiKey) {

      // SOLUCIÓN: Intentamos capturar la UI de Google Sheets de forma segura y directa
      let ui = null;
      try {
        ui = SpreadsheetApp.getUi();
      } catch (error) {
        // Estamos en un entorno sin interfaz (ej. Trigger de tiempo)
      }

      if (!ui) throw new Error("No hay credenciales configuradas para el proveedor activo y no hay interfaz para pedirlas.");

      const title = typeof UiText !== "undefined" ? UiText.dialogs.apiKeyTitle : "API KEY";
      const promptTxt = typeof UiText !== "undefined" ? UiText.dialogs.apiKeyPrompt : "Credenciales";

      const response = ui.prompt(
        `${title}: ${provider.label}`,
        promptTxt,
        ui.ButtonSet.OK_CANCEL
      );

      if (response.getSelectedButton() !== ui.Button.OK) return null; // Cancelación del usuario: no es un error

      apiKey = response.getResponseText().trim();

      const emptyError = typeof UiText !== "undefined" ? UiText.errors.apiKeyEmpty : "La API Key no puede estar vacía.";
      if (!apiKey) throw new Error(emptyError);
    }

    const credentials = { apiKey, baseUrl: baseUrl.replace(/\/$/, "") };
    provider.testConnection(credentials);

    if (!options || options.persist !== false) persistCredentials(provider, credentials);

    return credentials;
  }

  /**
   * Persiste de forma segura las credenciales introducidas por el usuario.
   */
  function persistCredentials(provider, credentials) {
    const propSet = typeof SystemProperties !== "undefined" ? SystemProperties.set : setSysProperties;
    propSet({
      [provider.apiKeyProperty]: credentials.apiKey,
      [provider.baseUrlProperty]: credentials.baseUrl
    });
    return credentials;
  }

  /**
   * Comprueba si un proveedor está desbloqueado/licenciado.
   * La versión gratuita permite MOCK_ERP y modos locales. STEL_ORDER requiere licencia de Serveix (10€).
   */
  function isProviderUnlocked(providerId) {
    if (providerId !== "STEL_ORDER") return true;
    if (typeof LicenseClient !== "undefined" && typeof LicenseClient.isUnlocked === "function") {
      return LicenseClient.isUnlocked();
    }
    const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;
    const provider = PROVIDER_ADAPTERS[providerId];
    const licenseProp = (provider && provider.licenseProperty) || "STEL_ORDER_LICENSE_KEY";
    const unlockedFlagProp = (provider && provider.unlockedFlagProperty) || "STEL_ORDER_UNLOCKED";
    const key = propGet(licenseProp);
    const unlockedFlag = propGet(unlockedFlagProp);
    return Boolean(unlockedFlag === "true" || (key && key.trim().length >= 4));
  }

  /**
   * Registra y desbloquea la licencia del Módulo STEL Order delegando en LicenseClient.
   */
  function unlockProvider(providerId, licenseKey) {
    if (providerId === "STEL_ORDER" && typeof LicenseClient !== "undefined" && typeof LicenseClient.activate === "function") {
      const result = LicenseClient.activate(licenseKey);
      return result.success;
    }
    if (!licenseKey || typeof licenseKey !== "string" || licenseKey.trim().length < 4) {
      return false;
    }
    const propSet = typeof SystemProperties !== "undefined" ? SystemProperties.set : setSysProperties;
    const provider = PROVIDER_ADAPTERS[providerId];
    const licenseProp = (provider && provider.licenseProperty) || "STEL_ORDER_LICENSE_KEY";
    const unlockedFlagProp = (provider && provider.unlockedFlagProperty) || "STEL_ORDER_UNLOCKED";
    propSet({
      [licenseProp]: licenseKey.trim(),
      [unlockedFlagProp]: "true"
    });
    return true;
  }

  /**
   * Enmascara una clave API para visualización segura en la interfaz (ej. ••••••••abcd).
   */
  function maskApiKey(apiKey) {
    if (!apiKey || typeof apiKey !== "string" || apiKey.trim() === "") return "(No configurada)";
    const clean = apiKey.trim();
    if (clean.length <= 4) return "••••";
    return "•".repeat(Math.min(clean.length - 4, 12)) + clean.slice(-4);
  }

  /**
   * Consulta el estado de las credenciales sin forzar prompt ni lanzar excepciones.
   */
  function getActiveCredentialsState(provider) {
    if (!provider) return { configured: false, maskedKey: "(Sin proveedor)", apiKey: "" };
    const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;
    const apiKey = propGet(provider.apiKeyProperty) || "";
    return {
      configured: Boolean(apiKey && apiKey.trim() !== ""),
      apiKey,
      maskedKey: maskApiKey(apiKey),
      baseUrl: propGet(provider.baseUrlProperty, provider.defaultBaseUrl || "")
    };
  }

  // Revelamos únicamente el contrato público del Gateway
  return Object.freeze({
    adapters: PROVIDER_ADAPTERS,
    getProviders,
    getInstallationOptions,
    getProvider,
    getCredentials: getProviderCredentials,
    persistCredentials,
    isProviderUnlocked,
    unlockProvider,
    maskApiKey,
    getActiveCredentialsState
  });
})();