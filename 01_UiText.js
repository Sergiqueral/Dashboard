/**
 * @fileoverview Catálogo único y estandarizado de textos visibles (UX Writing).
 * Centraliza todas las cadenas de texto para facilitar su mantenimiento y evitar
 * "textos mágicos" dispersos en la lógica de negocio.
 */

/**
 * Diccionario inmutable con todos los textos de la interfaz de usuario.
 * Está dividido en categorías lógicas según el componente de la UI que los consume.
 *
 * @constant {Object}
 */
const UI_TEXT = Object.freeze({

  /** Textos para los menús desplegables superiores de Google Sheets. */
  menu: Object.freeze({
    main: "► Panel Financiero",
    install: "⏏ Instalar sistema",
    repair: "⟲ Reparar hojas",
    reconfigure: "⎘ Cambiar proveedor",
    sync: "↻ Sincronizar proveedor activo",
    dashboard: "∑ Actualizar Dashboard",
    superadmin: "⚙ Superadmin",
    reset: "⚠ Limpiar datos",
    uninstall: "✕ Desinstalar sistema"
  }),

  /** Textos para ventanas emergentes, confirmaciones y avisos. */
  dialogs: Object.freeze({

    // Instalación
    installTitle: "Instalación del sistema",
    installQuestion: "¿Deseas crear las hojas del panel financiero?",
    installDone: "Sistema instalado",
    installDoneMessage: "Configura tu proveedor y sincroniza los datos.",

    // Credenciales
    apiKeyTitle: "Credenciales del proveedor",
    apiKeyPrompt: "🔑 INTRODUCE TU API KEY:",

    // Seguridad y Autorización
    authorizationTitle: "Autorización requerida",
    authorizationPrompt: "Para {action}:\n\n🔒 INTRODUCE LA CONTRASEÑA:",
    accessDeniedTitle: "Acceso denegado",
    accessDeniedMessage: "La contraseña introducida no es correcta.",

    // Limpieza de datos
    resetTitle: "Limpiar datos del sistema",
    resetPrompt: "Se vaciarán los datos (tus hojas personales están a salvo).\n\n⚠️ ESCRIBE EXACTAMENTE: BORRAR DATOS",
    resetDoneTitle: "Datos eliminados",
    resetDoneMessage: "Las hojas del sistema se han limpiado correctamente.",
    nothingToResetTitle: "Acción no disponible",
    nothingToResetMessage: "El sistema no está instalado todavía.",

    // Desinstalación
    uninstallTitle: "Desinstalar sistema",
    uninstallPrompt: "IRREVERSIBLE. Se eliminará el sistema (tus hojas están a salvo).\n\n🛑 ESCRIBE EXACTAMENTE: BORRAR TODO",
    uninstallDoneTitle: "Sistema desinstalado",
    uninstallDoneMessage: "El sistema ha sido eliminado por completo.",
    alreadyUninstalledTitle: "Acción no disponible",
    alreadyUninstalledMessage: "El sistema ya está desinstalado.",

    // Prevención de errores
    alreadyInstalledTitle: "El sistema ya está activo",
    alreadyInstalledMessage: "Utiliza «Reparar hojas» o «Cambiar proveedor»."
  }),

  /** Mensajes de excepciones para capturar errores de ejecución. */
  errors: Object.freeze({
    syncInProgress: "Sincronización en curso. Espera unos segundos.",
    apiKeyEmpty: "La API Key no puede estar vacía.",
    unknownProvider: "Proveedor no registrado: {provider}.",
    unknownProtectedAction: "Acción no reconocida: {action}."
  }),

  /** Notificaciones efímeras que aparecen en la esquina inferior de la pantalla. */
  toasts: Object.freeze({
    syncTitle: "Sincronización completada",
    syncComplete: "Se han sincronizado {records} registros."
  })
});

/**
 * Motor de plantillas ligero para interpolar variables dinámicas en los textos.
 * Reemplaza las etiquetas entre llaves (ej. {variable}) por el valor correspondiente.
 *
 * @param {string} template - La cadena de texto original que contiene las variables.
 * @param {Object} values - Un objeto cuyas claves coinciden con las variables del template.
 * @return {string} El texto final con las variables inyectadas.
 */
function Text(template, values) {
  return Object.keys(values || {}).reduce(
    (text, key) => text.replace(new RegExp(`\\{${key}\\}`, "g"), values[key]),
    template
  );
}