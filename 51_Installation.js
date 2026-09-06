/** Ciclo de vida minimo de instalacion con politica fail-first. */

/**
 * Ejecuta el flujo completo: preflight, confirmacion y reconciliacion.
 * No crea hojas ni persiste credenciales antes de validar el proveedor.
 * @return {boolean} True si la instalacion termina correctamente.
 */
function runInstallation() {
  return requireSuperadmin(() => {
    validateSystemCatalog();
    const chosenProviderId = uiSelectProvider();
    if (!chosenProviderId) return false; // Fail-fast si cancela o la eleccion es invalida
    setSysProperty(CONFIG.activeProviderProperty, chosenProviderId);

    const provider = getProvider();
    const credentials = getProviderCredentials(provider, { persist: false });
    if (!credentials) return false; // Cancelacion del usuario: no es un error
    const surplus = findMvpSurplusSheets();
    const message = buildInstallationPlan(provider, surplus);
    if (!uiConfirm("Instalacion del sistema", message)) return false;

    if (surplus.length > 0 && uiConfirm(
      "Hojas gestionadas sobrantes",
      `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta accion no se aplica a hojas externas. ¿Continuar?`
    )) {
      deleteMvpSurplusSheets(surplus);
    }

    persistMvpCredentials(provider, credentials);
    removeMvpProtections(); // Desbloqueamos por si es una reinstalacion
    ensureSheets();
    populateSystem();
    refreshDashboard();
    applyMvpSheetPolicy(); // Bloqueamos al final, tras la ultima escritura
    uiShowInfo("Instalacion completada", `Proveedor validado: ${provider.label}. El sistema esta listo para sincronizar.`);
    return true;
  });
}

function buildInstallationPlan(provider, surplus) {
  const lines = [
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
    if (definition.visible) sheet.showSheet();
    else sheet.hideSheet();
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
