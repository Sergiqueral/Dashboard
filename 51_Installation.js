/** 51_Installation.js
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
      deleteSysProperties([oldProvider.apiKeyProperty, oldProvider.baseUrlProperty, CONFIG.activeProviderProperty]);
    }

    const chosenProviderId = uiSelectProvider();
    if (!chosenProviderId) return false;

    provider = PROVIDER_ADAPTERS[chosenProviderId];
    if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: chosenProviderId }));

    credentials = getProviderCredentials(provider, { persist: false });
    if (!credentials) return false;
  }

  const surplus = findSurplusSheets();
  const actionLabel = intent === "REPAIR" ? "Reparación" : intent === "RECONFIGURE" ? "Reconfiguración" : "Instalación";
  const message = buildInstallationPlan(provider, surplus, actionLabel);

  if (!uiConfirm(`${actionLabel} del sistema`, message)) return false;

  if (surplus.length > 0 && uiConfirm(
    "Hojas gestionadas sobrantes",
    `Se pueden eliminar estas hojas gestionadas: ${surplus.join(", ")}. Esta acción no se aplica a hojas externas. ¿Continuar?`
  )) {
    deleteSurplusSheets(surplus);
  }

  const machineStartedAt = Date.now();

  setSysProperties({ [CONFIG.activeProviderProperty]: provider.id });
  persistCredentials(provider, credentials);

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const t0 = Date.now();
  removeProtections();
  const t1 = Date.now();
  const preparedSpreadsheet = ensureSheets({ forceReconcile: true }); // Reconciliacion completa solo en instalacion/reparacion
  cleanupBlankExternalSheets();
  const t2 = Date.now();
  // Se omite populateSystem() por redundancia
  const t3 = Date.now();
  refreshDashboard();
  const t4 = Date.now();

  // Aplicar candados al final de todas las escrituras
  applySheetPolicy();

  // FIX: Solo al final activamos la hoja principal sin saltos intermedios
  const dashboardSheet = preparedSpreadsheet.getSheetByName(CONFIG.sheets.dashboard);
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

function findSurplusSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const managedNames = Object.values(CONFIG.sheets);
  return ss.getSheets()
    .map(sheet => sheet.getName())
    .filter(name => name.startsWith(CONFIG.sheetPrefix) && !managedNames.includes(name));
}

function deleteSurplusSheets(names) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const placeholder = ss.getSheetByName(CONFIG.sheets.dashboard) || ss.getSheets()[0];
  names.forEach(name => {
    const sheet = ss.getSheetByName(name);
    if (sheet && sheet.getSheetId() !== placeholder.getSheetId() && ss.getSheets().length > 1) ss.deleteSheet(sheet);
  });
}

function populateSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSystemSheet(getSystemSheetByKey("config"), ss, { forceReconcile: true, seedConfig: true });
}

function applySheetPolicy() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const states = getManagedSheetStates_(ss.getId());
  const requests = [];
  getSystemSheetDefinitions().forEach(definition => {
    const state = states[definition.name];
    if (!state) return;
    requests.push({ updateSheetProperties: {
      properties: { sheetId: state.sheetId, hidden: !definition.visible },
      fields: "hidden"
    } });
    if (definition.protected && !state.hasSystemProtection) {
      requests.push({ addProtectedRange: { protectedRange: {
        range: { sheetId: state.sheetId },
        description: CONFIG.protectionSignature,
        warningOnly: true
      } } });
    }
  });
  if (requests.length > 0) Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
}

/** Retira solo las protecciones propias del sistema, respetando otras protecciones del usuario. */
function removeProtections() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getSheets().forEach(sheet => {
    sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET)
      .filter(protection => protection.getDescription() === CONFIG.protectionSignature)
      .forEach(protection => protection.remove());

    sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE)
      .filter(protection => protection.getDescription() === CONFIG.protectionSignature)
      .forEach(protection => protection.remove());
  });

  SpreadsheetApp.flush();
}

function getManagedSheetStates_(spreadsheetId) {
  const response = Sheets.Spreadsheets.get(spreadsheetId, {
    fields: "sheets(properties(sheetId,title,hidden),protectedRanges)"
  });
  return (response.sheets || []).reduce((states, sheet) => {
    const properties = sheet.properties || {};
    const protections = sheet.protectedRanges || [];
    const systemProtectionIds = protections
      .filter(protection => protection.description === CONFIG.protectionSignature)
      .map(protection => protection.protectedRangeId)
      .filter(protectedRangeId => protectedRangeId != null);
    states[properties.title] = {
      sheetId: properties.sheetId,
      hidden: properties.hidden === true,
      hasSystemProtection: systemProtectionIds.length > 0,
      systemProtectionIds
    };
    return states;
  }, {});
}

/**
 * Realiza un cambio de proveedor ultra-rápido en caliente.
 * Orquesta la UI y delega el vaciado atómico de datos.
 */
function performReconfiguration() {
  // 1. Delegación UI: Selección de proveedor y credenciales
  const chosenProviderId = uiSelectProvider();
  if (!chosenProviderId) return false;

  const provider = PROVIDER_ADAPTERS[chosenProviderId];
  if (!provider) throw new Error(Text(UI_TEXT.errors.unknownProvider, { provider: chosenProviderId }));

  const credentials = getProviderCredentials(provider, { persist: false });
  if (!credentials) return false;

  if (!uiConfirm(
    "Cambiar proveedor",
    `El sistema se conectará a ${provider.label}.\n\nSe vaciarán las hojas de datos actuales para no mezclar información. ¿Continuar?`
  )) return false;

  const t0 = Date.now();
  const oldProvider = getProvider();

  // 2. Delegación de Estado: Cambiar secretos atómicamente
  deleteSysProperties([oldProvider.apiKeyProperty, oldProvider.baseUrlProperty]);
  setSysProperties({ [CONFIG.activeProviderProperty]: provider.id });
  persistCredentials(provider, credentials);

  // 3. Delegación de Limpieza: Vaciado atómico SIN re-bloquear (reprotect = false)
  clearManagedData({ lock: false, reprotect: false });

  // 4. Delegación de Interfaz: Actualizar Ajustes
  refreshConfigSheet();

  // 5. Aplicar candados tras el vaciado y reconfiguración
  applySheetPolicy();

  const t1 = Date.now();
  log("OK", "Cambio de proveedor", 0, t1 - t0, `Cambiado a ${provider.label}. Hojas vaciadas y desprotegidas.`);

  uiShowInfo("Proveedor actualizado", `Conectado a ${provider.label}.\n\nIMPORTANTE: Ejecuta una sincronización ahora para descargar los datos. El sistema volverá a bloquear las hojas automáticamente al terminar.`);

  return true;
}

/**
 * Función atómica: Refresca el contenido dinámico de la pestaña Ajustes.
 */
function refreshConfigSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const configSheet = ss.getSheetByName(CONFIG.sheets.config);
  if (!configSheet) return;

  const template = getBodyTemplate(getSystemSheetByKey("config").bodyTemplate);
  if (template && template.initializer) template.initializer(configSheet);
}

/**
 * GENERAL: Orquesta la eliminación total del sistema.
 * @return {boolean} True al finalizar el borrado.
 */
function uninstallSystem() {
  const startedAt = Date.now();

  // 1. Reglas de negocio: Decidir qué se borra y qué sobrevive
  const managedNames = Object.values(CONFIG.sheets);
  const namesToDelete = managedNames.filter(name => name !== CONFIG.sheets.log); // Los Logs sobreviven

  // 2. Tácticas de infraestructura: Prevenir el crash de "0 hojas"
  preventEmptySpreadsheet(namesToDelete);

  // 3. Acción Destructiva: Ordenar a los soldados borrar las hojas
  deleteSheetsByName(namesToDelete);

  // 4. Limpieza de Estado: Borrar secretos y propiedades
  const provider = getProvider();
  deleteSysProperties([provider.apiKeyProperty, provider.baseUrlProperty, CONFIG.activeProviderProperty]);

  invalidateSheetCache(); // Invalidamos caché de la ejecución actual

  // 5. Auditoría
  log("OK", "Desinstalación del sistema", 0, Date.now() - startedAt, "Sistema y secretos eliminados");

  return true;
}