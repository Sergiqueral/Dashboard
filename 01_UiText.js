/** Catálogo único de textos visibles. */
const UI_TEXT = Object.freeze({
  menu: Object.freeze({
    main: "📊 Dashboard",
    install: "⚒ Instalar",
    repair: "🔧 Reparar hojas",
    reconfigure: "⇄ Cambiar proveedor",
    sync: "↻ Sincronizar proveedor activo",
    dashboard: "📈 Actualizar Dashboard",
    superadmin: "⚙ Superadmin",
    reset: "⚠ Limpiar datos ",
    uninstall: "🗑 Desinstalar sistema"
  }),
  dialogs: Object.freeze({
    installTitle: "Instalar",
    installQuestion: "Se crearán las hojas mínimas del Panel. ¿Continuar?",
    installDone: " instalado",
    installDoneMessage: "Configura las credenciales del proveedor activo y ejecuta la sincronización.",
    apiKeyTitle: "API key del proveedor",
    apiKeyPrompt: "Introduce la API key. Se guardará en Script Properties, no en una celda.",
    authorizationTitle: "Autorización de superadmin",
    authorizationPrompt: "Introduce la contraseña para: {action}.",
    accessDeniedTitle: "Acceso denegado",
    accessDeniedMessage: "La contraseña de superadmin no coincide.",
    resetTitle: "Limpiar datos ",
    resetPrompt: "Se borrarán únicamente los datos gestionados por el . Las hojas externas se conservarán. Escribe: BORRAR DATOS ",
    resetDoneTitle: "Datos  eliminados",
    resetDoneMessage: "Solo se limpiaron hojas gestionadas por el .",
    nothingToResetTitle: "Nada que limpiar",
    nothingToResetMessage: "El sistema no está instalado todavía: no hay datos gestionados que limpiar. Usa \"Instalar\" primero.",
    uninstallTitle: "Desinstalar sistema por completo",
    uninstallPrompt: "Esta acción ELIMINARÁ de forma permanente todas las hojas del sistema, la configuración y las credenciales guardadas. Tus hojas personales se conservarán. Escribe: BORRAR TODO",
    uninstallDoneTitle: "Sistema desinstalado",
    uninstallDoneMessage: "El framework ha sido eliminado. Tus hojas personales están intactas.",
    alreadyUninstalledTitle: "Nada que desinstalar",
    alreadyUninstalledMessage: "El sistema ya está desinstalado: no quedan hojas gestionadas ni credenciales guardadas.",
    alreadyInstalledTitle: "El sistema ya está instalado",
    alreadyInstalledMessage: "Usa \"Reparar hojas\" o \"Cambiar proveedor\" en el menú Superadmin."
  }),
  errors: Object.freeze({
    syncInProgress: "Ya existe una sincronización en curso.",
    apiKeyEmpty: "La API key no puede estar vacía.",
    unknownProvider: "Proveedor  no registrado: {provider}.",
    unknownProtectedAction: "Acción  no protegible: {action}."
  }),
  toasts: Object.freeze({
    syncTitle: "Sincronización",
    syncComplete: "Sincronizados {records} registros desde {provider}."
  })
});

function Text(template, values) {
  return Object.keys(values || {}).reduce(
    (text, key) => text.replace(new RegExp(`\\{${key}\\}`, "g"), values[key]),
    template
  );
}
