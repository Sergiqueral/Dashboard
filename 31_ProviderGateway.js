/** Gateway común de selección y credenciales de proveedores. */

/**
 * Resuelve el proveedor activo desde Script Properties o la configuración por defecto.
 * @return {Object} Adaptador registrado en MVP_PROVIDER_ADAPTERS.
 */
function getProvider() {
  const configuredId = getSysProperty(CONFIG.activeProviderProperty);
  const providerId = configuredId || MVP_DEFAULT_PROVIDER_ID;
  const provider = MVP_PROVIDER_ADAPTERS[providerId];
  if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: providerId }));
  return provider;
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
  if (!options || options.persist !== false) persistMvpCredentials(provider, credentials);
  return credentials;
}

function persistMvpCredentials(provider, credentials) {
  setSysProperty(provider.apiKeyProperty, credentials.apiKey);
  setSysProperty(provider.baseUrlProperty, credentials.baseUrl);
  return credentials;
}
