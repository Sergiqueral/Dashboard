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
      mainLabel: "📊 Panel Financiero",
      install: "🚀 Instalar Dashboard",
      connectProvider: "🔌 Conectar proveedor",
      repair: "🛠️ Reparar hojas",
      reconfigure: "🔀 Cambiar proveedor",
      sync: "🔁 Sincronizar proveedor activo",
      dashboard: "📈 Actualizar Dashboard",
      classifyFlowTypes: "🗂️ Clasificar Tipo de Flujo (Gastos/Ingresos Recurrentes)",
      superadmin: "🛡️ Superadmin",
      resetFormats: "🖌️ Restablecer formato de las hojas",
      reset: "🧹 Limpiar datos",
      uninstall: "🗑️ Desinstalar Dashboard"
    }),

    /** Textos para ventanas emergentes, confirmaciones y avisos. */
    dialogs: Object.freeze({
      // Instalación
      installTitle: "Instalación del Dashboard",
      installQuestion: "¿Deseas crear las hojas del Dashboard?",
      installDone: "Dashboard instalado",
      installDoneMessage: "Configura tu proveedor y sincroniza los datos.",
      reinstallTitle: "Dashboard ya instalado",
      reinstallPrompt: "El Dashboard ya está funcionando.\n\nEscribe 1 para REPARAR (restaurar hojas, formatos y fórmulas borradas).\nEscribe 2 para RECONFIGURAR (cambiar de proveedor o de API Key).",
      invalidOption: "Opción no válida.",

      // Selección del modo de instalación
      installModeTitle: "🚀 Modo de instalación",
      installModePrompt: "Elige cómo quieres preparar el Dashboard escribiendo su número:\n\n1. Instalación limpia — sin datos de ejemplo ni proveedor conectado. Tú decides más adelante cómo conectarlo.\n2. Con datos de ejemplo — crea una empresa demo con datos de muestra (ventas, compras, gastos, equipo, bancos...) sin conectar a ningún ERP real.\n3. Sincronizar con Stel Order — conecta con tu cuenta real de Stel Order y descarga tus datos reales.",
      installModeInvalid: "Opción no válida. Instalación cancelada.",
      installCleanDoneTitle: "Instalación limpia completada",
      installCleanDoneMessage: "El Dashboard se ha instalado sin datos de ejemplo ni proveedor conectado.\n\nCuando quieras, usa «Conectar proveedor» para conectar un ERP real y sincronizar tus datos.",

      // Credenciales
      apiKeyTitle: "🔑 API KEY activa",
      apiKeyPrompt: "Credenciales del proveedor",

      // Seguridad y Autorización
      authorizationTitle: "🔒 CONTRASEÑA",
      authorizationPrompt: "{action}",
      accessDeniedTitle: "Acceso denegado",
      accessDeniedMessage: "La contraseña introducida no es correcta.",
      setPasswordTitle: "🔒 Crear contraseña de superadmin",
      setPasswordPrompt: "Define la contraseña que protegerá las acciones (reparar, reconfigurar, borrar datos, desinstalar).",
      setPasswordEmpty: "La contraseña no puede estar vacía. Instalación cancelada.",
      confirmPasswordTitle: "🔒 Confirmar contraseña",
      confirmPasswordPrompt: "Vuelve a escribir la misma contraseña para confirmarla.",
      passwordMismatch: "Las dos contraseñas no coinciden. Instalación cancelada.",

      // Sincronización inicial (tras instalar/reparar)
      initialSyncQuestion: "¿Quieres sincronizar ahora con {provider} para descargar los datos?",
      initialSyncDoneTitle: "Sincronización completada",
      initialSyncDoneMessage: "{records} registros importados desde {provider} y Dashboard actualizado.",
      initialSyncFailedTitle: "Sincronización pendiente",
      initialSyncFailedMessage: "La instalación finalizó correctamente, pero la sincronización falló: {error}. Puedes reintentarla desde el menú.",

      // Restablecimiento visual
      resetFormatsTitle: "Restablecer formato",
      resetFormatsPrompt: "Se restaurará el formato visual de todas las hojas del Dashboard.\n\nSe conservarán los datos, fórmulas, semillas modificadas y todas las entradas manuales de Ajustes. ¿Continuar?",
      resetFormatsDoneTitle: "Formato restablecido",
      resetFormatsDoneMessage: "El formato de las hojas del Dashboard se ha restaurado sin modificar los datos introducidos.",

      // Limpieza de datos
      resetTitle: "⚠️ BORRAR DATOS",
      resetPrompt: "Se vaciarán los datos importados (tus hojas están a salvo).\n\nEscribe exactamente: BORRAR DATOS",
      resetDoneTitle: "Datos eliminados",
      resetDoneMessage: "Las hojas del Dashboard se han limpiado correctamente.",
      nothingToResetTitle: "Acción no disponible",
      nothingToResetMessage: "El Dashboard no está instalado todavía.",

      // Desinstalación
      uninstallTitle: "🛑 BORRAR TODO: ACCIÓN IRREVERSIBLE",
      uninstallPrompt: "Estás a punto de desinstalar el Dashboard. Esta acción no se puede deshacer.\n\n💥 Qué se elimina: Se borrarán permanentemente todas las hojas del Dashboard, configuraciones, formatos y datos vinculados. Todo el progreso se perderá.\n🛡️ Qué está a salvo: Las hojas y pestañas que tú hayas creado de forma manual NO se verán afectadas y permanecerán en este documento.\n\nPara confirmar que entiendes las consecuencias, escribe exactamente: BORRAR TODO",
      uninstallDoneTitle: "✅ Dashboard desinstalado",
      uninstallDoneMessage: "El Dashboard y todas sus configuraciones han sido eliminados por completo. Tal y como solicitaste, tus hojas manuales se han conservado intactas.",
      alreadyUninstalledTitle: "Acción no disponible",
      alreadyUninstalledMessage: "El Dashboard ya está desinstalado.",

      // Confirmaciones de operaciones diarias
      refreshDashboardTitle: "Actualizar Dashboard",
      refreshDashboardPrompt: "Se recalculará y repintará el Dashboard completo (KPIs, listas y matriz de tesorería) con los datos actuales de las hojas.\n\nNo se modifica ningún dato: es una operación visual y puede tardar unos segundos. ¿Continuar?",
      syncConfirmTitle: "Sincronizar proveedor",
      syncConfirmPrompt: "Se descargarán los datos de {provider}, se reemplazará el contenido importado de Ventas, Compras, Abonos y Gastos (con copia de seguridad y reversión automática si algo falla) y se actualizará el Dashboard al terminar.\n\n¿Continuar?",

      // Prevención de errores
      alreadyInstalledTitle: "El Dashboard ya está activo",
      alreadyInstalledMessage: "Utiliza «Actualizar Dashboard», «Reparar hojas» o «Cambiar proveedor» según lo que necesites.",

      // Estado sin proveedor conectado (instalación limpia)
      noProviderTitle: "Sin proveedor conectado",
      noProviderMessage: "No hay ningún proveedor de datos conectado. Usa «Conectar proveedor» del menú para configurarlo y poder sincronizar.",
      repairNoProviderDoneTitle: "Operación completada",
      repairNoProviderDoneMessage: "Las hojas del Dashboard se han reconstruido correctamente.\n\nNo hay proveedor conectado: usa «Conectar proveedor» cuando quieras sincronizar datos reales.",
      repairDoneTitle: "Reparación completada",
      repairDoneMessage: "Las hojas del Dashboard se han reconstruido correctamente.\n\nNo se ha sincronizado con ningún proveedor; si necesitas actualizar datos reales, usa «Sincronizar proveedor activo».",
      reconfigureDoneTitle: "Proveedor actualizado",
      reconfigureDoneMessage: "Conectado a {provider}.\n\nSe han vaciado los datos importados y el Dashboard se ha actualizado. Ejecuta «Sincronizar proveedor activo» para descargar los datos del nuevo proveedor.",

      // Clasificación de Tipo de Flujo
      classifyFlowTypesTitle: "Clasificación de Flujo de Caja",
      classifyFlowTypesPrompt: "Se rellenará automáticamente la columna «Tipo de Flujo» de las filas en blanco de Gastos Fijos e Ingresos Recurrentes según palabras clave de su Concepto/Categoría, y se actualizará el Dashboard.\n\nLas filas ya clasificadas no se modifican y podrás corregir cualquier resultado con el desplegable. ¿Continuar?",
      classifyFlowTypesNothingToDo: "Todas las partidas de Gastos Fijos e Ingresos Recurrentes ya tienen un Tipo de Flujo asignado. Ábrelas y usa el desplegable si quieres reclasificar alguna manualmente.",
      classifyFlowTypesDone: "Se han clasificado {count} partidas automáticamente según su Concepto/Categoría:\n\n{details}\n\nRevisa la columna \"Tipo de Flujo\" en Gastos Fijos e Ingresos Recurrentes y corrígela con el desplegable si alguna no es correcta."
    }),

    /** Mensajes de excepciones para capturar errores de ejecución. */
    errors: Object.freeze({
      syncInProgress: "Sincronización en curso. Espera unos segundos.",
      apiKeyEmpty: "La API Key no puede estar vacía.",
      unknownProvider: "Proveedor no registrado: {provider}.",
      unknownInstallMode: "Modo de instalación no reconocido: {mode}.",
      unknownProtectedAction: "Acción no reconocida: {action}."
    }),

    /** Notificaciones efímeras que aparecen en la esquina inferior de la pantalla. */
    toasts: Object.freeze({
      syncTitle: "Sincronización completada",
      syncComplete: "Se han sincronizado {records} registros y se ha actualizado el Dashboard.",
      dashboardTitle: "Dashboard actualizado",
      dashboardRefreshed: "El Dashboard se ha recalculado con los datos actuales."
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