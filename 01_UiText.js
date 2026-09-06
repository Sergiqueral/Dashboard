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
    installQuestion: "Se crearán las hojas necesarias para\nel panel financiero.\n\n¿Deseas continuar?",
    installDone: "Sistema instalado",
    installDoneMessage: "Configura las credenciales de tu proveedor\ny ejecuta la primera sincronización.",

    // Credenciales (Caja reducida)
    apiKeyTitle: "Credenciales del proveedor",
    apiKeyPrompt: "Introduce tu API Key.\n\nSe almacenará de forma segura en\nlas propiedades ocultas del sistema.",

    // Seguridad y Autorización (Caja reducida para el PIN)
    authorizationTitle: "Autorización requerida",
    authorizationPrompt: "Introduce la contraseña de Superadmin\npara permitir esta acción:\n\n{action}",
    accessDeniedTitle: "Acceso denegado",
    accessDeniedMessage: "La contraseña introducida no es correcta.",

    // Limpieza de datos
    resetTitle: "Limpiar datos del sistema",
    resetPrompt: "Se vaciarán únicamente los datos importados. Tus hojas personales se conservarán intactas.\n\nPara confirmar, escribe exactamente (en mayúsculas): BORRAR DATOS",
    resetDoneTitle: "Datos eliminados",
    resetDoneMessage: "Las hojas gestionadas por el sistema se han limpiado correctamente.",
    nothingToResetTitle: "Acción no disponible",
    nothingToResetMessage: "El sistema no está instalado todavía. No hay datos que limpiar. Usa la opción «Instalar sistema» primero.",

    // Desinstalación
    uninstallTitle: "Desinstalar sistema por completo",
    uninstallPrompt: "Esta acción es IRREVERSIBLE. Se eliminarán todas las hojas del sistema, la configuración y las credenciales guardadas.\n\nTus hojas personales se conservarán.\n\nPara confirmar, escribe exactamente (en mayúsculas): BORRAR TODO",
    uninstallDoneTitle: "Sistema desinstalado",
    uninstallDoneMessage: "El sistema ha sido eliminado por completo. Tus hojas personales están intactas.",
    alreadyUninstalledTitle: "Acción no disponible",

    // Prevención de errores
    alreadyUninstalledMessage: "El sistema ya está desinstalado. No quedan hojas gestionadas ni credenciales que borrar.",
    alreadyInstalledTitle: "El sistema ya está activo",
    alreadyInstalledMessage: "Para realizar cambios, utiliza las opciones «Reparar hojas» o «Cambiar proveedor» desde el menú Superadmin."
  }),

  /** Mensajes de excepciones para capturar errores de ejecución. */
  errors: Object.freeze({
    syncInProgress: "Ya existe una sincronización en curso. Por favor, espera unos segundos.",
    apiKeyEmpty: "La API Key no puede estar vacía.",
    unknownProvider: "El proveedor seleccionado no está registrado: {provider}.",
    unknownProtectedAction: "Acción no reconocida por el sistema de seguridad: {action}."
  }),

  /** Notificaciones efímeras que aparecen en la esquina inferior de la pantalla. */
  toasts: Object.freeze({
    syncTitle: "Sincronización completada",
    syncComplete: "Se han sincronizado {records} registros desde {provider}."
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