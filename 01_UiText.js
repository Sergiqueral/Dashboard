/**
 * 01_UiText.js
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
    mainLabel: "Panel Financiero",
    install: "Instalar sistema",
    repair: "Reparar hojas",
    reconfigure: "Cambiar proveedor",
    sync: "Sincronizar proveedor activo",
    dashboard: "Actualizar Dashboard",
    superadmin: "Superadmin",
    reset: "Limpiar datos",
    uninstall: "Desinstalar sistema"
  }),

  /** Textos para ventanas emergentes, confirmaciones y avisos. */
  dialogs: Object.freeze({
    // Instalación
    installTitle: "Instalación del sistema",
    installQuestion: "¿Deseas crear las hojas del panel financiero?",
    installDone: "Sistema instalado",
    installDoneMessage: "Configura tu proveedor y sincroniza los datos.",
    reinstallTitle: "Sistema ya instalado", // Añadido desde tu versión anterior
    reinstallPrompt: "El framework ya está funcionando.\n\nEscribe 1 para REPARAR (restaurar hojas, formatos y fórmulas borradas).\nEscribe 2 para RECONFIGURAR (cambiar de proveedor o de API Key).",
    invalidOption: "Opción no válida.",

    // Credenciales
    apiKeyTitle: "🔑 API KEY activa",
    apiKeyPrompt: "Credenciales del proveedor",

    // Seguridad y Autorización
    authorizationTitle: "🔒 CONTRASEÑA",
    authorizationPrompt: "{action}",
    accessDeniedTitle: "Acceso denegado",
    accessDeniedMessage: "La contraseña introducida no es correcta.",

    // Limpieza de datos
    resetTitle: "⚠️ BORRAR DATOS",
    resetPrompt: "Se vaciarán los datos importados (tus hojas están a salvo).\n\nEscribe exactamente: BORRAR DATOS",
    resetDoneTitle: "Datos eliminados",
    resetDoneMessage: "Las hojas del sistema se han limpiado correctamente.",
    nothingToResetTitle: "Acción no disponible",
    nothingToResetMessage: "El sistema no está instalado todavía.",

    // Desinstalación
    uninstallTitle: "🛑 BORRAR TODO",
    uninstallPrompt: "Se eliminará el sistema (tus hojas están a salvo).\n\nEscribe exactamente: BORRAR TODO",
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
 * Ahora incluye protección contra valores nulos o indefinidos en el template original.
 *
 * @param {string} template - La cadena de texto original que contiene las variables.
 * @param {Object} values - Un objeto cuyas claves coinciden con las variables del template.
 * @return {string} El texto final con las variables inyectadas.
 */
function Text(template, values) {
  // Salvaguarda: si el template es nulo, devolvemos una cadena vacía para evitar bloqueos
  if (typeof template !== "string") return "";

  return Object.keys(values || {}).reduce(
    (text, key) => text.replace(new RegExp(`\\{${key}\\}`, "g"), values[key]),
    template
  );
}