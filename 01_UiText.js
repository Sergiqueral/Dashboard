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

    // Credenciales (Contexto primero, orden clara al final)
    apiKeyTitle: "Credenciales del proveedor",
    apiKeyPrompt: "Esta clave se almacenará de forma segura en\nlas propiedades ocultas del sistema.\n\n🔑 INTRODUCE TU API KEY:",

    // Seguridad y Autorización (Contexto primero, orden clara al final)
    authorizationTitle: "Autorización requerida",
    authorizationPrompt: "Acción solicitada: {action}.\n\n🔒 INTRODUCE LA CONTRASEÑA:",
    accessDeniedTitle: "Acceso denegado",
    accessDeniedMessage: "La contraseña introducida no es correcta.",

    // Limpieza de datos (Contexto primero, orden clara al final)
    resetTitle: "Limpiar datos del sistema",
    resetPrompt: "Se vaciarán únicamente los datos importados.\nTus hojas personales se conservarán intactas.\n\n⚠️ ESCRIBE EXACTAMENTE: BORRAR DATOS",
    resetDoneTitle: "Datos eliminados",
    resetDoneMessage: "Las hojas gestionadas por el sistema se han limpiado correctamente.",
    nothingToResetTitle: "Acción no disponible",
    nothingToResetMessage: "El sistema no está instalado todavía. No hay datos que limpiar. Usa la opción «Instalar sistema» primero.",

    // Desinstalación (Contexto primero, orden clara al final)
    uninstallTitle: "Desinstalar sistema por completo",
    uninstallPrompt: "Acción IRREVERSIBLE. Se eliminará el sistema\n(tus hojas personales están a salvo).\n\n🛑 ESCRIBE EXACTAMENTE: BORRAR TODO",
    uninstallDoneTitle: "Sistema desinstalado",
    uninstallDoneMessage: "El sistema ha sido eliminado por completo. Tus hojas personales están intactas.",
    alreadyUninstalledTitle: "Acción no disponible",
    alreadyUninstalledMessage: "El sistema ya está desinstalado. No quedan hojas gestionadas ni credenciales que borrar.",

    // Prevención de errores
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