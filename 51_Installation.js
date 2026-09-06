/** Ciclo de vida minimo de instalacion con politica fail-first. */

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
    if (!credentials) return false; // Cancelación del usuario
  } else {
    if (intent === "RECONFIGURE") {
      const oldProvider = getProvider();
      deleteSysProperty(oldProvider.apiKeyProperty);
      deleteSysProperty(oldProvider.baseUrlProperty);
      deleteSysProperty(CONFIG.activeProviderProperty);
    }

    const chosenProviderId = uiSelectProvider();
    if (!chosenProviderId) return false; // Fail-fast si cancela

    // FIX: Resolvemos el objeto adaptador en memoria SIN escribir aún en ScriptProperties
    provider = MVP_PROVIDER_ADAPTERS[chosenProviderId];
    if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: chosenProviderId }));

    credentials = getProviderCredentials(provider, { persist: false });
    if (!credentials) return false; // Cancelación en la API Key: salimos limpios sin ensuciar ScriptProperties
  }

  const surplus = findMvpSurplusSheets();
  const actionLabel = intent === "REPAIR" ? "Reparación" : intent === "RECONFIGURE" ? "Reconfiguración" : "Instalación";
  const message = buildInstallationPlan(provider, surplus, actionLabel);

  if (!uiConfirm(`${actionLabel} del sistema`, message)) return false; // Cancelación en confirmación final: tampoco ensucia estado

  if (surplus.length > 0 && uiConfirm(
    "Hojas gestionadas sobrantes",
    `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta acción no se aplica a hojas externas. ¿Continuar?`
  )) {
    deleteMvpSurplusSheets(surplus);
  }

  const machineStartedAt = Date.now(); // Última interacción humana superada

  // PERSISTENCIA ATÓMICA: Guardamos el proveedor activo y credenciales únicamente al iniciar el trabajo real
  setSysProperty(CONFIG.activeProviderProperty, provider.id);
  persistMvpCredentials(provider, credentials);

  const t0 = Date.now();
  removeMvpProtections(); // Desbloqueamos por si es una reinstalación
  const t1 = Date.now();
  ensureSheets();
  cleanupBlankExternalSheets(); // Barrendero: elimina restos vacíos tipo "Hoja 6"
  const t2 = Date.now();
  populateSystem();
  const t3 = Date.now();
  refreshDashboard();
  const t4 = Date.now();
  applyMvpSheetPolicy(); // Bloqueamos al final, tras la última escritura
  const t5 = Date.now();

  const breakdown = `1. removeProtections: ${t1 - t0}ms | 2. ensureSheets: ${t2 - t1}ms | 3. populate: ${t3 - t2}ms | 4. refreshDashboard: ${t4 - t3}ms | 5. applyPolicy: ${t5 - t4}ms`;
  log("OK", actionLabel, 0, t5 - machineStartedAt, breakdown);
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
