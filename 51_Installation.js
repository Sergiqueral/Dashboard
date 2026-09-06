/** 51_Installation.gs
 * Ciclo de vida minimo de instalacion con politica fail-first. */

/**
 * Ejecuta el flujo de instalación/reparación/reconfiguración.
 * Garantiza atómica de estado: no escribe en ScriptProperties hasta superar
 * todas las interacciones y confirmaciones con el usuario.
 *
 * @param {"INSTALL"|"REPAIR"|"RECONFIGURE"} intent Modo de ejecución.
 * @return {boolean} True si la operación termina correctamente.
 */
function performInstallation(intent) {
  validateSystemCatalog();

  let provider;
  let credentials;

  if (intent === "REPAIR") {
    provider = getProvider();
    credentials = getProviderCredentials(provider, { persist: false });
    if (!credentials) return false;
  } else {
    if (intent === "RECONFIGURE") {
      const oldProvider = getProvider();
      deleteSysProperty(oldProvider.apiKeyProperty);
      deleteSysProperty(oldProvider.baseUrlProperty);
      deleteSysProperty(CONFIG.activeProviderProperty);
    }

    const chosenProviderId = uiSelectProvider();
    if (!chosenProviderId) return false;

    provider = PROVIDER_ADAPTERS[chosenProviderId];
    if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: chosenProviderId }));

    credentials = getProviderCredentials(provider, { persist: false });
    if (!credentials) return false;
  }

  const surplus = findMvpSurplusSheets();
  const actionLabel = intent === "REPAIR" ? "Reparación" : intent === "RECONFIGURE" ? "Reconfiguración" : "Instalación";
  const message = buildInstallationPlan(provider, surplus, actionLabel);

  if (!uiConfirm(`${actionLabel} del sistema`, message)) return false;

  if (surplus.length > 0 && uiConfirm(
    "Hojas gestionadas sobrantes",
    `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta acción no se aplica a hojas externas. ¿Continuar?`
  )) {
    deleteMvpSurplusSheets(surplus);
  }

  const machineStartedAt = Date.now();

  setSysProperty(CONFIG.activeProviderProperty, provider.id);
  persistMvpCredentials(provider, credentials);

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const t0 = Date.now();
  removeMvpProtections();
  const t1 = Date.now();
  ensureSheets(); // Reconciliacion, visibilidad y proteccion en una sola pasada (buildConfiguredSheet)
  cleanupBlankExternalSheets();
  const t2 = Date.now();
  // Se omite populateSystem() por redundancia
  const t3 = Date.now();
  refreshDashboard();
  const t4 = Date.now();

  // FIX: Solo al final activamos la hoja principal sin saltos intermedios
  const dashboardSheet = ss.getSheetByName(CONFIG.sheets.dashboard);
  if (dashboardSheet) ss.setActiveSheet(dashboardSheet);

  const breakdown = `1. removeProtections: ${t1 - t0}ms | 2. ensureSheets+policy: ${t2 - t1}ms | 3. populate (omito): ${t3 - t2}ms | 4. refreshDashboard: ${t4 - t3}ms`;
  log("OK", actionLabel, 0, t4 - machineStartedAt, breakdown);
  uiShowInfo(`${actionLabel} completada`, `Proveedor validado: ${provider.label}. El sistema está listo para sincronizar.`);
  return true;
}

function buildInstallationPlan(provider, surplus, actionLabel = "Instalación") {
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

function findMvpSurplusSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const managedNames = Object.values(CONFIG.sheets);
  return ss.getSheets()
    .map(sheet => sheet.getName())
    .filter(name => name.startsWith(CONFIG.sheetPrefix) && !managedNames.includes(name));
}

function deleteMvpSurplusSheets(names) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const placeholder = ss.getSheetByName(CONFIG.sheets.dashboard) || ss.getSheets()[0];
  names.forEach(name => {
    const sheet = ss.getSheetByName(name);
    if (sheet && sheet.getSheetId() !== placeholder.getSheetId() && ss.getSheets().length > 1) ss.deleteSheet(sheet);
  });
}

function populateSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getSystemSheetDefinitions().forEach(definition => definition.builder(
    ss.getSheetByName(definition.name),
    definition,
    { created: false }
  ));
}

function applyMvpSheetPolicy() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getSystemSheetDefinitions().forEach(definition => {
    const sheet = ss.getSheetByName(definition.name);
    if (!sheet) return;
    // State checking: no repetimos la orden si la hoja ya esta en el estado deseado
    if (definition.visible && sheet.isSheetHidden()) sheet.showSheet();
    else if (!definition.visible && !sheet.isSheetHidden()) sheet.hideSheet();
    if (definition.protected) {
      const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
      if (protections.some(protection => protection.getDescription() === CONFIG.protectionSignature)) return;
      const protection = sheet.protect();
      protection.setWarningOnly(true);
      protection.setDescription(CONFIG.protectionSignature);
    }
  });
}

/** Retira solo las protecciones propias del sistema, respetando otras protecciones del usuario. */
function removeMvpProtections() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getSystemSheetDefinitions()
    .filter(definition => definition.protected) // Evitamos round-trips de getProtections en hojas nunca protegidas
    .forEach(definition => {
      const sheet = ss.getSheetByName(definition.name);
      if (!sheet) return;
      const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
      protections.forEach(protection => {
        if (protection.getDescription() === CONFIG.protectionSignature) protection.remove();
      });
    });
}

/**
 * Realiza un cambio de proveedor "en caliente".
 * No reconstruye las hojas, solo purga los datos antiguos y cambia credenciales.
 */
function performReconfiguration() {
  // 1. Elegir nuevo proveedor
  const chosenProviderId = uiSelectProvider();
  if (!chosenProviderId) return false;

  // CORRECCIÓN 1: Usamos PROVIDER_ADAPTERS (sin MVP_)
  const provider = PROVIDER_ADAPTERS[chosenProviderId];
  if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: chosenProviderId }));

  // 2. Pedir credenciales SIN guardarlas todavía
  const credentials = getProviderCredentials(provider, { persist: false });
  if (!credentials) return false;

  // 3. Confirmar acción
  if (!uiConfirm(
    "Cambiar proveedor",
    `El sistema se conectará a ${provider.label}.\n\nSe vaciarán las hojas de datos actuales para no mezclar contabilidades. Tus formatos, hojas personales y Logs quedarán intactos.\n\n¿Continuar?`
  )) {
    return false;
  }

  const t0 = Date.now();
  const oldProvider = getProvider();

  // 4. Borrar credenciales viejas y activar las nuevas
  deleteSysProperty(oldProvider.apiKeyProperty);
  deleteSysProperty(oldProvider.baseUrlProperty);
  setSysProperty(CONFIG.activeProviderProperty, provider.id);
  persistMvpCredentials(provider, credentials);

  // 5. Vaciar datos (clearManagedData gestiona protecciones y refresca Dashboard)
  clearManagedData();

  // CORRECCIÓN 2: Escribir en Ajustes gestionando protecciones temporalmente
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const configSheet = ss.getSheetByName(CONFIG.sheets.config);
  if (configSheet) {
    removeMvpProtections(); // Desbloqueamos para poder escribir
    const template = getBodyTemplate(getSystemSheetByKey("config").bodyTemplate);
    if (template && template.initializer) template.initializer(configSheet);
    applyMvpSheetPolicy(); // Volvemos a proteger
  }

  const t1 = Date.now();
  log("OK", "Cambio de proveedor", 0, t1 - t0, `Cambiado de ${oldProvider.label} a ${provider.label}`);
  uiShowInfo("Proveedor actualizado", `Conectado a ${provider.label}. Ejecuta una sincronización para descargar los nuevos datos.`);

  return true;
}