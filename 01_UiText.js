/**
 * 01_UiText.js
 * Nivel: Capa de Dominio (Configuración y Modelos)
 * Responsabilidad: Catálogo único y estandarizado de textos visibles (UX Writing).
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const UiText = (function () {
  const DICTIONARY = Object.freeze({

    /** Textos para los menús desplegables superiores de Google Sheets. */
    menu: Object.freeze({
      mainLabel: "Panel Financiero",
      install: "Instalar sistema",
      repair: "Reparar hojas",
      reconfigure: "Cambiar proveedor",
      sync: "Sincronizar proveedor activo",
      dashboard: "Actualizar Dashboard",
      classifyFlowTypes: "Clasificar Tipo de Flujo (Gastos/Ingresos Recurentes)",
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
      reinstallTitle: "Sistema ya instalado",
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
      setPasswordTitle: "🔒 Crear contraseña de superadmin",
      setPasswordPrompt: "Antes de instalar, define la contraseña que protegerá las acciones administrativas (reparar, reconfigurar, borrar datos, desinstalar).",
      setPasswordEmpty: "La contraseña no puede estar vacía. Instalación cancelada.",
      confirmPasswordTitle: "🔒 Confirmar contraseña",
      confirmPasswordPrompt: "Vuelve a escribir la misma contraseña para confirmarla.",
      passwordMismatch: "Las dos contraseñas no coinciden. Instalación cancelada.",

      // Sincronización inicial (tras instalar/reparar)
      initialSyncQuestion: "¿Quieres sincronizar ahora con {provider} para descargar los datos?",
      initialSyncDoneTitle: "Sincronización completada",
      initialSyncDoneMessage: "{records} registros importados desde {provider}.",
      initialSyncFailedTitle: "Sincronización pendiente",
      initialSyncFailedMessage: "La instalación finalizó correctamente, pero la sincronización falló: {error}. Puedes reintentarla desde el menú.",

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
      alreadyInstalledMessage: "Utiliza «Reparar hojas» o «Cambiar proveedor».",

      // Clasificación de Tipo de Flujo
      classifyFlowTypesTitle: "Clasificación de Flujo de Caja",
      classifyFlowTypesNothingToDo: "Todas las partidas de Gastos Fijos e Ingresos Recurentes ya tienen un Tipo de Flujo asignado. Ábrelas y usa el desplegable si quieres reclasificar alguna manualmente.",
      classifyFlowTypesDone: "Se han clasificado {count} partidas automáticamente según su Concepto/Categoría:\n\n{details}\n\nRevisa la columna \"Tipo de Flujo\" en Gastos Fijos e Ingresos Recurentes y corrígela con el desplegable si alguna no es correcta."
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
   * @param {string} template - La cadena de texto original.
   * @param {Object} values - Diccionario de variables.
   * @return {string} Texto final inyectado.
   */
  const formatText = (template, values) => {
    if (typeof template !== "string") return "";
    return Object.keys(values || {}).reduce(
      (text, key) => text.replace(new RegExp(`\\{${key}\\}`, "g"), values[key]),
      template
    );
  };

  // Exponemos el diccionario y la función formateadora en un solo objeto global "UiText"
  return Object.freeze({
    menu: DICTIONARY.menu,
    dialogs: DICTIONARY.dialogs,
    errors: DICTIONARY.errors,
    toasts: DICTIONARY.toasts,
    format: formatText
  });
})();