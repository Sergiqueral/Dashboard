/** Ciclo de vida minimo de instalacion con politica fail-first. */

/**
 * Ejecuta el flujo completo: preflight, confirmacion y reconciliacion.
 * Detecta si es una primera instalacion, una reparacion o una reconfiguracion.
 * @return {boolean} True si la instalacion/reparacion termina correctamente.
 */
function runInstallation() {
  return requireSuperadmin(() => {
    validateSystemCatalog();

    const isInstalled = hasSysProperty(CONFIG.activeProviderProperty);
    let intent = "INSTALL";

    if (isInstalled) {
      const ui = getSafeUi();
      const answer = uiAskText(UI_TEXT.dialogs.reinstallTitle, UI_TEXT.dialogs.reinstallPrompt);
      if (!answer || answer.getSelectedButton() !== ui.Button.OK) return false;

      const choice = answer.getResponseText().trim();
      if (choice === "1") intent = "REPAIR";
      else if (choice === "2") intent = "RECONFIGURE";
      else {
        uiShowInfo("Operación cancelada", UI_TEXT.dialogs.invalidOption);
        return false;
      }
    }

    let provider;
    let credentials;

    if (intent === "REPAIR") {
      provider = getProvider();
      credentials = getProviderCredentials(provider, { persist: false });
      if (!credentials) return false; // Cancelacion del usuario: no es un error
    } else {
      if (intent === "RECONFIGURE") {
        const oldProvider = getProvider();
        deleteSysProperty(oldProvider.apiKeyProperty);
        deleteSysProperty(oldProvider.baseUrlProperty);
        deleteSysProperty(CONFIG.activeProviderProperty);
      }

      const chosenProviderId = uiSelectProvider();
      if (!chosenProviderId) return false; // Fail-fast si cancela o la eleccion es invalida
      setSysProperty(CONFIG.activeProviderProperty, chosenProviderId);

      provider = getProvider();
      credentials = getProviderCredentials(provider, { persist: false });
      if (!credentials) return false; // Cancelacion del usuario: no es un error
    }

    const surplus = findMvpSurplusSheets();
    const actionLabel = intent === "REPAIR" ? "Reparación" : "Instalación";
    const message = buildInstallationPlan(provider, surplus, actionLabel);
    if (!uiConfirm(`${actionLabel} del sistema`, message)) return false;

    if (surplus.length > 0 && uiConfirm(
      "Hojas gestionadas sobrantes",
      `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta accion no se aplica a hojas externas. ¿Continuar?`
    )) {
      deleteMvpSurplusSheets(surplus);
    }

    const machineStartedAt = Date.now(); // Ultima interaccion humana superada: medimos solo tiempo de maquina
    persistMvpCredentials(provider, credentials);

    const t0 = Date.now();
    removeMvpProtections(); // Desbloqueamos por si es una reinstalacion
    const t1 = Date.now();
    ensureSheets();
    cleanupBlankExternalSheets(); // Barrendero: elimina restos vacios tipo "Hoja 6"
    const t2 = Date.now();
    populateSystem();
    const t3 = Date.now();
    refreshDashboard();
    const t4 = Date.now();
    applyMvpSheetPolicy(); // Bloqueamos al final, tras la ultima escritura
    const t5 = Date.now();

    const breakdown = `1. removeProtections: ${t1 - t0}ms | 2. ensureSheets: ${t2 - t1}ms | 3. populate: ${t3 - t2}ms | 4. refreshDashboard: ${t4 - t3}ms | 5. applyPolicy: ${t5 - t4}ms`;
    log("OK", actionLabel, 0, t5 - machineStartedAt, breakdown);
    uiShowInfo(`${actionLabel} completada`, `Proveedor validado: ${provider.label}. El sistema esta listo para sincronizar.`);
    return true;
  });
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
  getSystemSheetDefinitions().forEach(definition => {
    const sheet = ss.getSheetByName(definition.name);
    if (!sheet) return;
    const protections = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    protections.forEach(protection => {
      if (protection.getDescription() === CONFIG.protectionSignature) protection.remove();
    });
  });
}
