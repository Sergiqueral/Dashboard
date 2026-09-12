/**
 * 31_ProviderGateway.js
 * Nivel: Adaptadores (Infraestructura / Gateway)
 * Responsabilidad: Gateway común de selección, validación y credenciales de proveedores.
 * Patrón: Namespace (IIFE) para aislar el registro y evitar la contaminación global.
 */

const ProviderGateway = (function () {
  const DEFAULT_PROVIDER_ID = "MOCK_ERP";

  const _dynamicAdapters = {};
  let _dynamicModulesLoaded = false;

  // Resolutor de dependencias seguro para los adaptadores (estáticos y dinámicos)
  const resolveAdapter = (name) => {
    if (name === "MOCK_ERP") {
      return typeof MockProvider !== "undefined" ? MockProvider : (typeof MOCK_PROVIDER !== "undefined" ? MOCK_PROVIDER : null);
    }
    if (name === "STEL_ORDER") {
      if (typeof StelOrderProvider !== "undefined") return StelOrderProvider;
      if (typeof globalThis !== "undefined" && globalThis.StelOrderProvider) return globalThis.StelOrderProvider;
      return _dynamicAdapters["STEL_ORDER"] || null;
    }
    return _dynamicAdapters[name] || null;
  };

  /** Registro extensible de proveedores registrados en el sistema. */
  const PROVIDER_ADAPTERS = Object.freeze({
    get MOCK_ERP() { return resolveAdapter("MOCK_ERP"); },
    get STEL_ORDER() { return resolveAdapter("STEL_ORDER"); }
  });

  /**
   * Carga dinámica de módulos instalados en las propiedades del documento.
   * Permite que un Dashboard limpio reciba conectores externos sin modificar su repositorio.
   */
  function loadDynamicModules_() {
    if (_dynamicModulesLoaded) return;
    try {
      const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;
      const stelCode = propGet("DYNAMIC_MODULE_STEL_ORDER");
      if (stelCode && typeof stelCode === "string" && stelCode.trim() !== "") {
        const loader = new Function(stelCode);
        loader();
        if (typeof StelOrderProvider !== "undefined") {
          _dynamicAdapters["STEL_ORDER"] = StelOrderProvider;
        } else if (typeof globalThis !== "undefined" && globalThis.StelOrderProvider) {
          _dynamicAdapters["STEL_ORDER"] = globalThis.StelOrderProvider;
        }
      }
    } catch (err) {
      console.warn("Aviso: Error al instanciar módulo dinámico STEL Order:", err.message);
    }
    _dynamicModulesLoaded = true;
  }

  /**
   * Registra e inyecta dinámicamente el código de un módulo externo.
   *
   * @param {string} moduleId Identificador del módulo (ej: STEL_ORDER).
   * @param {string} code Código fuente JavaScript descargado desde el servidor de licencias.
   * @return {Object} El adaptador registrado y validado.
   */
  function registerDynamicModule(moduleId, code) {
    if (!moduleId || !code || typeof code !== "string" || code.trim() === "") {
      throw new Error("Código de módulo externo vacío o inválido.");
    }

    // Ejecutar en sandbox
    const loader = new Function(code);
    loader();

    let adapter = null;
    if (moduleId === "STEL_ORDER") {
      adapter = (typeof StelOrderProvider !== "undefined")
        ? StelOrderProvider
        : (typeof globalThis !== "undefined" ? globalThis.StelOrderProvider : null);
    }
    if (!adapter) {
      throw new Error(`El módulo ${moduleId} no definió un adaptador válido.`);
    }

    validateProviderAdapter_(adapter);
    _dynamicAdapters[moduleId] = adapter;

    // Persistir código en Script Properties
    const propSet = typeof SystemProperties !== "undefined" ? SystemProperties.set : setSysProperties;
    propSet({ ["DYNAMIC_MODULE_" + moduleId]: code });
    _dynamicModulesLoaded = true;

    return adapter;
  }

  /**
   * Desinstala un módulo dinámico del sistema y borra su código persistido.
   */
  function removeDynamicModule(moduleId) {
    delete _dynamicAdapters[moduleId];
    if (moduleId === "STEL_ORDER") {
      if (typeof globalThis !== "undefined") delete globalThis.StelOrderProvider;
    }
    const propDelete = typeof SystemProperties !== "undefined" ? SystemProperties.delete : null;
    if (propDelete) propDelete("DYNAMIC_MODULE_" + moduleId);
    _dynamicModulesLoaded = false;
  }

  /**
   * Comprueba si un proveedor específico está disponible y cargado en el sistema.
   */
  function hasProvider(providerId) {
    loadDynamicModules_();
    return Boolean(resolveAdapter(providerId));
  }

  /** Devuelve todos los adaptadores registrados y valida su contrato. */
  function getProviders() {
    loadDynamicModules_();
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
   * Comprueba si un proveedor está disponible y desbloqueado en el sistema.
   * Si no está cargado el conector STEL Order, devuelve false para mostrar opciones de compra/instalación.
   */
  function isProviderUnlocked(providerId) {
    if (providerId === "MOCK_ERP") return true;
    if (providerId === "STEL_ORDER") {
      return hasProvider("STEL_ORDER");
    }
    return false;
  }

  /**
   * Registra y desbloquea la licencia de un proveedor.
   */
  function unlockProvider(providerId, licenseKey) {
    const propSet = typeof SystemProperties !== "undefined" ? SystemProperties.set : setSysProperties;
    propSet({
      [`${providerId}_LICENSE_KEY`]: licenseKey,
      [`${providerId}_UNLOCKED`]: "true"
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

  /**
   * Catálogo de anuncios/promociones comerciales configurado por SERVEIX para cada proveedor.
   * Totalmente desacoplado: permite al embudo de venta actuar como anuncio dinámico sin inducir a error.
   */
  const DEFAULT_PROVIDER_ADS = Object.freeze({
    STEL_ORDER: Object.freeze({
      providerId: "STEL_ORDER",
      label: "STEL Order",
      symbol: "🦍",
      brandColor: "#FD6C00",
      secondaryColor: "#282848",
      claim: "Haz tu negocio y tu vida más fácil",
      rating: "4,9/5 (+3.000 reseñas)",
      price: "10 €",
      checkoutUrl: "https://www.serveix.me",
      licenseType: "Licencia comercial de SERVEIX (Pago único con actualizaciones)",
      partnerBadge: "Solution Partner de STEL Order",
      systemApproval: "Desarrollo independiente de SERVEIX · Soporte directo",
      description: "Sincroniza tus facturas, cobros y pagos con STEL Order en tiempo real.",
      legalNotice: "Aviso legal y de responsabilidad: Esta plantilla de Google Sheets y su conector han sido desarrollados íntegramente por SERVEIX de forma independiente. SERVEIX es Solution Partner de STEL Order. No es un software oficial de STEL Order, ni está avalado, recomendado ni soportado por STEL Order. STEL Order no es responsable del funcionamiento, integridad de datos, soporte o mantenimiento de esta plantilla. El soporte técnico es gestionado exclusivamente por SERVEIX."
    })
  });

  /**
   * Devuelve el anuncio o información comercial por defecto para un proveedor (embudo de venta).
   */
  function getDefaultAd(providerId) {
    return DEFAULT_PROVIDER_ADS[providerId] || null;
  }

  /**
   * Obtiene el manifiesto completo del proveedor consultando su adaptador si está presente,
   * o recurriendo al anuncio configurado por SERVEIX si el módulo aún no está instalado.
   */
  function getProviderManifest(providerId) {
    loadDynamicModules_();
    const adapter = resolveAdapter(providerId);
    if (adapter) {
      if (typeof adapter.getManifest === "function") {
        return adapter.getManifest();
      }
      if (adapter.commercial) {
        return Object.freeze({
          id: adapter.id,
          label: adapter.label,
          commercial: adapter.commercial,
          legalNotice: adapter.commercial.legalNotice || (getDefaultAd(providerId) ? getDefaultAd(providerId).legalNotice : "")
        });
      }
    }
    return getDefaultAd(providerId);
  }

  /**
   * Devuelve los metadatos comerciales y legales de un proveedor (precio, badge, disclaimer, etc.).
   */
  function getCommercialInfo(providerId) {
    const manifest = getProviderManifest(providerId);
    if (!manifest) return null;
    if (manifest.commercial) return manifest.commercial;
    return manifest;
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
    getActiveCredentialsState,
    hasProvider,
    registerDynamicModule,
    removeDynamicModule,
    loadDynamicModules: loadDynamicModules_,
    getDefaultAd,
    getProviderManifest,
    getCommercialInfo
  });
})();