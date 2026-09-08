/** Gateway común de selección y credenciales de proveedores. */

/** Registro extensible de proveedores registrados en el sistema. */
const PROVIDER_ADAPTERS = Object.freeze({
  STEL_ORDER: STEL_ORDER_PROVIDER,
  MOCK_ERP: MOCK_PROVIDER // Simplemente añades/quitas líneas aquí
});

const DEFAULT_PROVIDER_ID = "STEL_ORDER";

/**
 * Resuelve el proveedor activo desde Script Properties o la configuración por defecto.
 * @return {Object} Adaptador registrado en PROVIDER_ADAPTERS.
 */
function getProvider() {
  const configuredId = getSysProperty(CONFIG.activeProviderProperty);
  const providerId = configuredId || DEFAULT_PROVIDER_ID;
  const provider = PROVIDER_ADAPTERS[providerId];
  if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: providerId }));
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
  if (typeof provider.id !== "string" || provider.id.trim() === "") {
    throw new Error("Contrato de Proveedor roto: Falta la propiedad obligatoria 'id'.");
  }
  if (typeof provider.label !== "string" || provider.label.trim() === "") {
    throw new Error(`Contrato de Proveedor roto [${provider.id}]: Falta la propiedad obligatoria 'label'.`);
  }
  if (typeof provider.apiKeyProperty !== "string" || provider.apiKeyProperty.trim() === "") {
    throw new Error(`Contrato de Proveedor roto [${provider.label}]: Falta la propiedad obligatoria 'apiKeyProperty'.`);
  }
  if (typeof provider.baseUrlProperty !== "string" || provider.baseUrlProperty.trim() === "") {
    throw new Error(`Contrato de Proveedor roto [${provider.label}]: Falta la propiedad obligatoria 'baseUrlProperty'.`);
  }

  // 2. Validación de métodos de la Capa Anticorrupción
  if (typeof provider.testConnection !== "function") {
    throw new Error(`Contrato de Proveedor roto [${provider.label}]: No implementa la función 'testConnection()'.`);
  }
  if (typeof provider.fetchData !== "function") {
    throw new Error(`Contrato de Proveedor roto [${provider.label}]: No implementa la función 'fetchData()'.`);
  }

  return true;
}

/**
 * Obtiene credenciales usando metadatos del adaptador activo.
 * @param {Object} provider Adaptador registrado.
 * @return {{apiKey: string, baseUrl: string}|null} Credenciales normalizadas, o null si el usuario cancela.
 */
function getProviderCredentials(provider, options) {
  let apiKey = getSysProperty(provider.apiKeyProperty);
  let baseUrl = getSysProperty(provider.baseUrlProperty, provider.defaultBaseUrl);
  if (!apiKey) {
    const ui = getSafeUi();
    if (!ui) throw new Error("No hay credenciales configuradas para el proveedor activo.");
    const response = ui.prompt(
      `${UI_TEXT.dialogs.apiKeyTitle}: ${provider.label}`,
      UI_TEXT.dialogs.apiKeyPrompt,
      ui.ButtonSet.OK_CANCEL
    );
    if (response.getSelectedButton() !== ui.Button.OK) return null; // Cancelacion del usuario: no es un error
    apiKey = response.getResponseText().trim();
    if (!apiKey) throw new Error(UI_TEXT.errors.apiKeyEmpty);
  }
  const credentials = { apiKey, baseUrl: baseUrl.replace(/\/$/, "") };
  provider.testConnection(credentials);
  if (!options || options.persist !== false) persistCredentials(provider, credentials);
  return credentials;
}

function persistCredentials(provider, credentials) {
  setSysProperties({
    [provider.apiKeyProperty]: credentials.apiKey,
    [provider.baseUrlProperty]: credentials.baseUrl
  });
  return credentials;
}
