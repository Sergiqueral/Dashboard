/** Entradas UI de Apps Script: menus, dialogs, alerts y toasts. */
function onOpen() {
  createProjectMenu();
}

function install() {
  return runInstallation();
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

function uiSyncProvider() {
  const ui = getSafeUi();
  if (!ui) return false;
  try {
    const prepared = syncProvider();
    SpreadsheetApp.getActiveSpreadsheet().toast(
      Text(UI_TEXT.toasts.syncComplete, { records: prepared.totalRecords, provider: prepared.providerLabel || "proveedor activo" }),
      UI_TEXT.toasts.syncTitle,
      STYLES.toastSeconds
    );
    return prepared;
  } catch (error) {
    ui.alert("Error de sincronización", error.message, ui.ButtonSet.OK);
    return false;
  }
}


function uiResetData() {
  return withSuperadmin("RESET_DATA", () => {
    const ui = getSafeUi();
    const answer = ui.prompt(UI_TEXT.dialogs.resetTitle, UI_TEXT.dialogs.resetPrompt, ui.ButtonSet.OK_CANCEL);
    if (answer.getSelectedButton() !== ui.Button.OK || answer.getResponseText().trim() !== "BORRAR DATOS") return false;
    clearManagedData();
    ui.alert(UI_TEXT.dialogs.resetDoneTitle, UI_TEXT.dialogs.resetDoneMessage, ui.ButtonSet.OK);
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

  const response = ui.prompt(
    UI_TEXT.dialogs.authorizationTitle,
    Text(UI_TEXT.dialogs.authorizationPrompt, { action: policy.label }),
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() !== ui.Button.OK) return false;

  const expectedPassword = getSysProperty(
    SECURITY_CONFIG.superadminPasswordProperty,
    SECURITY_CONFIG.defaultSuperadminPassword
  );

  if (response.getResponseText() !== expectedPassword) {
    ui.alert(UI_TEXT.dialogs.accessDeniedTitle, UI_TEXT.dialogs.accessDeniedMessage, ui.ButtonSet.OK);
    return false;
  }

  return callback();
}