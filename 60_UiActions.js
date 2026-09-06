/**
 * 60_UiActions.gs
 * Entradas UI de Apps Script: menus, dialogs, alerts y toasts.
 */

/**
 * Trigger nativo de Google Apps Script (Punto de entrada automático).
 * Se ejecuta de forma automática cada vez que un usuario abre el libro en Google Sheets.
 * Actúa exclusivamente como el inicializador de la interfaz, delegando la construcción
 * dinámica del menú a la capa del catálogo.
 *
 * @param {Object} e Objeto del evento de apertura (inyectado automáticamente por Google).
 */
function onOpen(e) {
  createMenu();
}

/**
 * GENERAL DE UI: Orquesta el flujo de instalación desde el menú.
 * Actúa como guardián preventivo y gestiona la autorización del usuario
 * antes de delegar el trabajo pesado al núcleo.
 *
 * @return {boolean} True si la instalación finaliza con éxito.
 */
function uiInstallSystem() {
  // 1. Prevención: Si ya está instalado, repintamos el menú (por si hubo un fallo visual) y abortamos.
  if (isSystemInstalled()) {
    createMenu();
    uiShowInfo(UI_TEXT.dialogs.alreadyInstalledTitle, UI_TEXT.dialogs.alreadyInstalledMessage);
    return false;
  }

  // 2. Autorización y Ejecución
  return requireSuperadmin(() => {

    // Delegamos el trabajo al General de Instalación (en 51_Installation.js)
    const isDone = performInstallation("INSTALL");

    // 3. Consecuencias UI: Si todo fue bien, mostramos las nuevas opciones del menú
    if (isDone) {
      createMenu();
    }

    return isDone;
  });
}

/** Reconstruye hojas, formatos y formulas usando el proveedor y credenciales ya guardados. */
function uiRepairSystem() {
  return requireSuperadmin(() => performInstallation("REPAIR"));
}

/** Purga los datos actuales y cambia el proveedor activo en caliente. */
function uiReconfigureSystem() {
  return requireSuperadmin(() => performReconfiguration());
}

/** Obtiene la interfaz solo cuando la ejecución tiene un usuario interactivo. */
function getSafeUi() {
  try {
    return SpreadsheetApp.getUi();
  } catch (error) {
    return null;
  }
}

/**
 * Muestra un diálogo de confirmación (Sí/No).
 * @return {boolean} True si el usuario pulsa YES, false si cancela o es headless.
 */
function uiConfirm(title, prompt) {
  const ui = getSafeUi();
  if (!ui) return false; // Bloqueo seguro ante triggers/ejecuciones headless
  const response = ui.alert(title, prompt, ui.ButtonSet.YES_NO);
  return response === ui.Button.YES;
}

/** Muestra una notificación temporal abajo a la derecha. Falla silenciosamente si no hay UI activa. */
function uiShowToast(message, title = "", timeoutSeconds = 5) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss && ss.toast) ss.toast(message, title, timeoutSeconds);
  } catch (error) {
    // Contexto headless, ignoramos el toast
  }
}

/** Muestra un cuadro de diálogo informativo con un botón OK. Falla silenciosamente si no hay UI activa. */
function uiShowInfo(title, message) {
  const ui = getSafeUi();
  if (ui) ui.alert(title, message, ui.ButtonSet.OK);
}

/**
 * Muestra un cuadro de diálogo solicitando texto al usuario.
 * @return {PromptResponse|null} La respuesta, o null si es headless.
 */
function uiAskText(title, prompt) {
  const ui = getSafeUi();
  if (!ui) return null;
  return ui.prompt(title, prompt, ui.ButtonSet.OK_CANCEL);
}

/** Inicia el flujo de sincronización desde la interfaz de usuario. */
function uiSyncProvider() {
  if (!getSafeUi()) return false;

  try {
    // 1. UI: Obtenemos credenciales ANTES de bloquear el documento
    const provider = getProvider();
    const credentials = getProviderCredentials(provider);

    // Si el usuario le dio a "Cancelar" al pedirle la API Key, abortamos limpiamente
    if (!credentials) return false;

    // 2. CORE: Pasamos el control al Gateway de Sincronización
    const prepared = runSynchronizedSync(provider, credentials);

    // 3. UI: Informamos del éxito
    uiShowToast(
      Text(UI_TEXT.toasts.syncComplete, { records: prepared.totalRecords, provider: provider.label }),
      UI_TEXT.toasts.syncTitle,
      STYLES.toastSeconds
    );
    return prepared;

  } catch (error) {
    // UI: Manejo de errores visuales
    uiShowInfo("Error de sincronización", error.message);
    return false;
  }
}


function uiResetData() {
  if (!isSystemInstalled()) {
    uiShowInfo(UI_TEXT.dialogs.nothingToResetTitle, UI_TEXT.dialogs.nothingToResetMessage);
    return false; // Fail-fast: no resucitamos el sistema solo para vaciarlo
  }
  return withSuperadmin("RESET_DATA", () => {
    const ui = getSafeUi();
    const answer = uiAskText(UI_TEXT.dialogs.resetTitle, UI_TEXT.dialogs.resetPrompt);
    if (!answer || answer.getSelectedButton() !== ui.Button.OK || answer.getResponseText().trim() !== "BORRAR DATOS") return false;
    clearManagedData();
    uiShowInfo(UI_TEXT.dialogs.resetDoneTitle, UI_TEXT.dialogs.resetDoneMessage);
    return true;
  });
}

function uiUninstallSystem() {
  if (!isSystemInstalled()) {
    uiShowInfo(UI_TEXT.dialogs.alreadyUninstalledTitle, UI_TEXT.dialogs.alreadyUninstalledMessage);
    return false; // Fail-fast: no molestamos con contraseña si no hay nada que borrar
  }
  return withSuperadmin("UNINSTALL", () => {
    const ui = getSafeUi();
    const answer = uiAskText(UI_TEXT.dialogs.uninstallTitle, UI_TEXT.dialogs.uninstallPrompt);
    if (!answer || answer.getSelectedButton() !== ui.Button.OK || answer.getResponseText().trim() !== "BORRAR TODO") return false;
    uninstallSystem();
    createMenu(); // Repintamos el menu: ahora debe ofrecer "Instalar" de nuevo
    uiShowInfo(UI_TEXT.dialogs.uninstallDoneTitle, UI_TEXT.dialogs.uninstallDoneMessage);
    return true;
  });
}

/**
 * Middleware para proteger funciones. Pide contraseña antes de ejecutar el callback.
 *
 * @param {string} actionKey Clave registrada en PROTECTED_ACTIONS.
 * @param {Function} callback Función real a ejecutar si el acceso es concedido.
 * @return {*} El resultado del callback o false si se deniega el acceso.
 */
function withSuperadmin(actionKey, callback) {
  const policy = PROTECTED_ACTIONS[actionKey];
  if (!policy) throw new Error(`Acción no declarada en las políticas: ${actionKey}`);

  const ui = getSafeUi();
  if (!ui) {
    console.warn(`[SEGURIDAD] Intento bloqueado: automatización intentó ejecutar la acción protegida ${actionKey}.`);
    return false;
  }

  const response = uiAskText(
    UI_TEXT.dialogs.authorizationTitle,
    Text(UI_TEXT.dialogs.authorizationPrompt, { action: policy.label })
  );

  if (!response || response.getSelectedButton() !== ui.Button.OK) return false;

  const expectedPassword = getSysProperty(
    SECURITY_CONFIG.superadminPasswordProperty,
    SECURITY_CONFIG.defaultSuperadminPassword
  );

  if (response.getResponseText() !== expectedPassword) {
    uiShowInfo(UI_TEXT.dialogs.accessDeniedTitle, UI_TEXT.dialogs.accessDeniedMessage);
    return false;
  }

  return callback();
}

/** Azucar sobre withSuperadmin para proteger el flujo de instalacion. */
function requireSuperadmin(callback) {
  return withSuperadmin("INSTALL", callback);
}

/**
 * Muestra los proveedores disponibles y pide al usuario que elija uno.
 * @return {string|null} El ID del proveedor elegido o null si cancela o la eleccion es invalida.
 */
function uiSelectProvider() {
  const providers = Object.values(PROVIDER_ADAPTERS);
  if (providers.length === 1) return providers[0].id; // Autoseleccion: evita friccion si solo hay un proveedor

  const ui = getSafeUi();
  if (!ui) return null;

  const menuText = providers.map((provider, index) => `${index + 1}. ${provider.label}`).join("\n");
  const response = uiAskText("Proveedor de Datos", `Selecciona el proveedor de datos introduciendo su número:\n\n${menuText}`);
  if (!response || response.getSelectedButton() !== ui.Button.OK) return null;

  const selectedProvider = providers[parseInt(response.getResponseText().trim(), 10) - 1];
  if (!selectedProvider) {
    uiShowInfo("Selección inválida", "El número introducido no corresponde a ningún proveedor.");
    return null;
  }
  return selectedProvider.id;
}