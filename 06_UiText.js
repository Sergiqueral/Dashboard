/**
 * 06_UiText.js
 * Nivel: Capa de Dominio (Configuración y Modelos)
 * Responsabilidad: Catálogo único y estandarizado de textos visibles (UX Writing).
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const UiText = (function () {
  const DICTIONARY = Object.freeze({

    /** Textos para los menús desplegables superiores de Google Sheets. */
    menu: Object.freeze({
      mainLabel: "📊 Panel financiero",
      install: "🚀 Instalar por primera vez",
      repairInstall: "🛠️ Reparar / Reinstalar Sistema",
      connectProvider: "🔌 Conectar proveedor",
      sync: "🔁 Sincronizar datos",
      syncDynamic: "🔁 Sincronizar {provider}",
      dashboard: "📈 Actualizar Dashboard",
      classifyFlowTypes: "🗂️ Clasificar Flujos de Caja",
      unlockStelOrder: "💎 Desbloquear Módulo STEL Order (10€)",
      manageLicense: "🔑 Gestionar Licencia",
      infoModal: "ℹ️ Información y ayuda",
      maintenance: "⚙️ Mantenimiento y Sistema",
      diagnose: "🔍 Diagnóstico de Salud del Sistema",
      repair: "🛠️ Reparar estructura (hojas, fórmulas y rangos)",
      resetFormats: "🖌️ Reparar formatos y estilos",
      configApiKey: "🔑 Configurar API Key",
      reconfigure: "🔀 Cambiar o conectar proveedor",
      reset: "🧹 Vaciar datos importados",
      migrateData: "📦 Migrar datos desde otro Dashboard",
      uninstall: "🗑️ Desinstalar dashboard",
      installExternalModule: "🔌 Conectar STEL Order (Licencia)",
      menuConnectStelOrder: "💎 Conectar STEL Order (Licencia)",
      serveixAdmin: "🔐 SERVEIX Control",
      issueLicense: "🔑 Emitir Clave de Licencia",
      openLicenses: "📋 Ver Base de Licencias"
    }),

    /** Textos para ventanas emergentes, confirmaciones y avisos. */
    dialogs: Object.freeze({
      // Instalación
      installTitle: "🚀 Instalación del Dashboard",
      installQuestion: "Vas a iniciar la instalación del sistema base.\n\n¿Deseas continuar y crear las hojas necesarias?",
      installDone: "✅ Dashboard instalado",
      installDoneMessage: "El sistema base está listo. El siguiente paso es configurar tu proveedor y sincronizar los datos.",
      reinstallTitle: "ℹ️ Dashboard ya instalado",
      reinstallPrompt: "El Dashboard ya está funcionando en este documento.\n\nOpciones disponibles:\nEscribe 1 - REPARAR (restaura hojas, formatos y fórmulas borradas).\nEscribe 2 - RECONFIGURAR (cambia de proveedor o de API Key).",
      invalidOption: "Opción no válida. Por seguridad, se ha cancelado la operación.",

      // Selección del modo de instalación
      installModeTitle: "🚀 Modo de instalación",
      installModePrompt: "Elige el modo de instalación escribiendo su número. Las opciones disponibles se detectan automáticamente:",
      installModeCleanLabel: "Instalación limpia",
      installModeCleanDesc: "Sin datos ni proveedor. Lo configurarás tú más adelante.",
      installModeDemoLabel: "Datos de ejemplo",
      installModeDemoDesc: "Crea una empresa demo para probar el sistema.",
      installModeStelLabel: "Conectar STEL Order (Módulo oficial)",
      installModeStelDesc: "Sincroniza tus facturas y cobros reales en tiempo real. Requiere licencia en https://www.serveix.me",
      installModeStelBanner: "💡 ¿Utilizas STEL Order en tu empresa?\nExiste un conector oficial desarrollado por SERVEIX para sincronizar tus ventas, compras y tesorería automáticamente.\n👉 Adquiere tu licencia en: https://www.serveix.me\n(Escribe 3 para activar tu clave ahora o adquiérela en la web).",
      installModeInvalid: "Opción no válida. Se ha cancelado la instalación.",
      installCleanDoneTitle: "✅ Instalación limpia completada",
      installCleanDoneMessage: "El Dashboard está instalado y vacío.\n\n💡 ¿Utilizas STEL Order? Sincroniza tus facturas y cobros reales adquiriendo tu conector oficial en https://www.serveix.me y actívalo desde el menú «💎 Conectar Módulo STEL Order».",

      // Instalación y entrega de módulos externos (STEL Order)
      installModuleTitle: "💎 Conectar Módulo STEL Order",
      installModulePrompt: "Para sincronizar con STEL Order en tiempo real se requiere el conector oficial de SERVEIX (Licencia comercial de por vida con actualizaciones por 10 €).\n\n👉 Compra tu licencia en: https://www.serveix.me\n\nSi ya dispones de tu clave de licencia (ej. STEL-XXXX-XXXX-XXXX), escríbela a continuación:",
      installModuleSuccess: "🎉 ¡Módulo STEL Order descargado e instalado con éxito en este Dashboard!",
      installModuleConfigureApiKeyPrompt: "¿Deseas configurar tu API Key ahora para sincronizar tus transacciones?",
      installModuleFailed: "No se pudo activar el conector:\n\n{error}\n\n👉 Puedes obtener o revisar tu licencia en: https://www.serveix.me",
      installModuleConnecting: "Validando licencia y descargando conector oficial...",
      installModuleHelpTitle: "💡 Adquirir Módulo STEL Order",
      installModuleHelpMessage: "Puedes adquirir tu licencia oficial en cualquier momento en https://www.serveix.me.\n\nUna vez la recibas por correo electrónico, pulsa en el menú «💎 Conectar Módulo STEL Order» para activarla al instante.",

      // Credenciales y Licenciamiento
      apiKeyTitle: "🔑 API KEY activa",
      apiKeyPrompt: "Introduce las credenciales de acceso de tu proveedor:",
      licenseTitle: "🔒 Módulo STEL Order (SERVEIX)",
      licenseRequiredPrompt: "La versión gratuita te permite usar el Dashboard con datos manuales o de prueba.\n\nPara sincronizar con las APIs oficiales de STEL Order, adquiere el módulo por solo 10 € (pago único de por vida con actualizaciones):\n👉 Compra tu licencia en: https://www.serveix.me\n\nSi ya tienes tu clave de licencia, escríbela a continuación:",
      licenseSuccessTitle: "🎉 ¡Módulo Desbloqueado!",
      licenseSuccessMessage: "Licencia de STEL Order activada de por vida con derecho a actualizaciones. Ya puedes configurar tu API Key.",
      licenseInvalidTitle: "⚠️ Clave no válida",
      licenseInvalidMessage: "La clave introducida no es válida. Puedes conseguir tu clave en https://www.serveix.me por 10 €.",
      licenseStatusTitle: "🔑 Licencia de Módulo STEL Order",
      licenseStatusActiveMessage: "Estado: ✅ ACTIVADA DE POR VIDA\nClave: {key}\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de licencia por otra, escríbela a continuación:",

      // Configuración de API Key
      apiKeyConfigTitle: "🔑 Configuración de API Key",
      apiKeyConfigPrompt: "Proveedor activo: {provider}\nAPI Key actual: {maskedKey}\n\nIntroduce una nueva API Key para actualizarla (o pulsa Cancelar para no cambiarla):",
      apiKeyConfigSuccess: "✅ Credenciales actualizadas correctamente para {provider}.",

      // Diagnóstico
      diagnosticTitle: "🔍 Diagnóstico de Salud del Sistema",

      // Seguridad y Autorización
      authorizationTitle: "🔒 CONTRASEÑA",
      authorizationPrompt: "Esta es una acción protegida.\n\n{action}",
      accessDeniedTitle: "❌ Acceso denegado",
      accessDeniedMessage: "La contraseña introducida es incorrecta. Vuelve a intentarlo.",
      setPasswordTitle: "🔒 Crear contraseña (Opcional)",
      setPasswordPrompt: "Crea una contraseña maestra para proteger acciones críticas (Opcional: pulsa Cancelar o déjala en blanco para omitir):",
      setPasswordEmpty: "Se ha omitido la contraseña maestra. Las acciones críticas solicitarán confirmación estándar.",
      confirmPasswordTitle: "🔒 Confirmar contraseña",
      confirmPasswordPrompt: "Vuelve a escribir la misma contraseña para confirmarla:",
      passwordMismatch: "Las contraseñas no coinciden. Se ha cancelado la instalación.",

      // Sincronización inicial (tras instalar/reparar)
      initialSyncQuestion: "¿Deseas descargar los datos de {provider} ahora para poblar el Dashboard?",
      initialSyncDoneTitle: "✅ Sincronización completada",
      initialSyncDoneMessage: "Se han importado {records} registros desde {provider} y el Dashboard está actualizado.",
      initialSyncFailedTitle: "⚠️ Sincronización pendiente",
      initialSyncFailedMessage: "La instalación terminó bien, pero hubo un problema al sincronizar: {error}.\n\nRevisa tus credenciales en Ajustes y vuelve a intentarlo desde el menú «Sincronizar proveedor activo».",

      // Restablecimiento visual
      resetFormatsTitle: "🖌️ Restablecer formato",
      resetFormatsPrompt: "Se restaurará el diseño original de todas las hojas del Dashboard.\n\nNo perderás información: tus datos, fórmulas, semillas y entradas manuales se conservarán intactos.\n\n¿Deseas continuar?",
      resetFormatsDoneTitle: "✅ Formato restablecido",
      resetFormatsDoneMessage: "El diseño de las hojas ha vuelto a su estado original sin afectar a tus datos.",

      // Limpieza de datos
      resetTitle: "⚠️ BORRAR DATOS",
      resetPrompt: "Se eliminarán permanentemente todos los datos importados del ERP (las hojas que creaste a mano están a salvo).\n\nPara confirmar, escribe exactamente: BORRAR DATOS",
      resetDoneTitle: "✅ Datos eliminados",
      resetDoneMessage: "El sistema ha vaciado correctamente todos los datos importados.",
      nothingToResetTitle: "ℹ️ Acción no disponible",
      nothingToResetMessage: "El Dashboard todavía no está instalado, por lo que no hay datos que borrar.",

      // Migración entre Dashboards
      migrateTitle: "📦 Migrar datos desde otro Dashboard",
      migratePrompt: "Pega el enlace (URL) o ID de tu Dashboard anterior para importar automáticamente tus tablas manuales (Gastos Fijos, Bancos, Equipo, Ajustes):",
      migrateConfirmTitle: "⚠️ Confirmar Importación",
      migrateConfirmPrompt: "Se van a importar los datos del Dashboard anterior a este documento.\n\nLas filas de tus hojas operativas serán actualizadas con los valores importados.\n\n¿Deseas continuar?",
      migrateInvalidUrl: "No se pudo acceder al documento indicado. Comprueba que el enlace sea correcto y que tu cuenta de Google tenga permisos de lectura.",
      migrateSuccessTitle: "✅ Migración Completada",
      migrateSuccessMessage: "Se han transferido con éxito tus datos:\n\n{details}\n\nEl Dashboard ha sido recalculado automáticamente.",

      // Desinstalación
      uninstallTitle: "🛑 BORRAR TODO: ACCIÓN IRREVERSIBLE",
      uninstallPrompt: "Vas a eliminar el Dashboard completo. Esta acción no se puede deshacer.\n\n💥 Qué se destruye: Hojas del sistema, configuraciones, formatos y datos vinculados.\n🛡️ Qué se conserva: Únicamente las hojas y pestañas que hayas creado tú manualmente.\n\nSi entiendes las consecuencias, escribe exactamente: BORRAR TODO",
      uninstallKeepLicenseTitle: "🔑 Conservar Licencia Comercial",
      uninstallKeepLicensePrompt: "Se ha detectado una licencia comercial de STEL Order activa en este documento.\n\n¿Deseas CONSERVAR tu licencia para futuras instalaciones en este archivo?\n\n• Pulsa [SÍ] para conservarla (Recomendado). Si vuelves a instalar el Dashboard, STEL Order seguirá desbloqueado.\n• Pulsa [NO] para borrarla por completo junto con el resto del sistema.",
      uninstallDoneTitle: "✅ Dashboard desinstalado",
      uninstallDoneMessage: "El Dashboard y sus configuraciones se han eliminado correctamente. Tus hojas manuales se conservan intactas.",
      alreadyUninstalledTitle: "ℹ️ Acción no disponible",
      alreadyUninstalledMessage: "El Dashboard no se encuentra en este documento, ya está desinstalado.",

      // Confirmaciones de operaciones diarias
      refreshDashboardTitle: "📈 Actualizar Dashboard",
      refreshDashboardPrompt: "Se recalculará visualmente todo el panel (KPIs y tesorería) usando los datos que tienes ahora mismo en las hojas.\n\nEsta operación no modifica tus datos, pero puede tardar unos segundos.\n\n¿Deseas continuar?",
      syncConfirmTitle: "🔁 Sincronizar datos",
      syncConfirmPrompt: "Se descargarán los datos más recientes de {provider} para actualizar el Dashboard.\n\nEsto reemplazará el contenido actual de Ventas, Compras, Abonos y Gastos (se creará una copia de seguridad automática por precaución).\n\n¿Deseas continuar?",

      // Prevención de errores
      alreadyInstalledTitle: "ℹ️ El Dashboard ya está activo",
      alreadyInstalledMessage: "El sistema ya está funcionando. Ve al menú y utiliza «Actualizar Dashboard», «Reparar estructura» o «Cambiar proveedor» según lo que necesites.",

      // Estado sin proveedor conectado (instalación limpia)
      noProviderTitle: "🔌 Sin proveedor conectado",
      noProviderMessage: "Actualmente no tienes ningún origen de datos vinculado. Ve al menú y selecciona «Conectar proveedor» para configurarlo.",
      repairNoProviderDoneTitle: "✅ Operación completada",
      repairNoProviderDoneMessage: "Las hojas del Dashboard se han reconstruido con éxito.\n\nComo no hay proveedor conectado, recuerda usar «Conectar proveedor» cuando quieras bajar datos reales.",
      repairDoneTitle: "✅ Reparación completada",
      repairDoneMessage: "Las hojas del Dashboard se han reconstruido con éxito.\n\nPara actualizar los datos con tu ERP, ve al menú y haz clic en «Sincronizar datos».",
      reconfigureDoneTitle: "✅ Proveedor actualizado",
      reconfigureDoneMessage: "Te has conectado correctamente a {provider}.\n\nSe han limpiado los datos anteriores. Para descargar la nueva información, ejecuta «Sincronizar datos».",

      // Clasificación de Tipo de Flujo
      classifyFlowTypesTitle: "🗂️ Clasificación de Flujo de Caja",
      classifyFlowTypesPrompt: "El sistema buscará palabras clave en el Concepto de tus Gastos Fijos e Ingresos Recurrentes para asignarles automáticamente un «Tipo de Flujo» si la celda está vacía.\n\nLas filas que ya clasificaste no se tocarán.\n\n¿Deseas continuar?",
      classifyFlowTypesNothingToDo: "ℹ️ No hay nada que clasificar. Todas tus partidas ya tienen un Tipo de Flujo asignado. Puedes cambiarlas a mano usando los desplegables de las celdas.",
      classifyFlowTypesDone: "✅ Se han clasificado {count} partidas automáticamente:\n\n{details}\n\nPor favor, revisa la columna «Tipo de Flujo» y usa los desplegables si necesitas corregir alguna.",

      // Instalación dinámica de módulos remotos
      installModuleTitle: "💎 Conectar Módulo STEL Order",
      installModulePrompt: "Introduce tu clave de licencia oficial de SERVEIX (ej. STEL-XXXX-XXXX-XXXX):\n\nSi todavía no la tienes, puedes adquirirla en https://www.serveix.me",
      installModuleConnecting: "Validando licencia y descargando conector oficial...",
      installModuleSuccess: "🎉 ¡Módulo STEL Order descargado e instalado con éxito en este Dashboard!",
      installModuleConfigureApiKeyPrompt: "El conector de STEL Order ya está activo en tu sistema.\n\n¿Deseas configurar tu API Key ahora para sincronizar tus transacciones?",
      installModuleFailed: "No se pudo activar el módulo:\n\n{error}\n\nSi necesitas ayuda o adquirir una licencia, visita https://www.serveix.me o escribe a info@serveix.me"
    }),

    /** Mensajes de excepciones para capturar errores de ejecución. */
    errors: Object.freeze({
      syncInProgress: "⏳ Ya hay una sincronización en curso. Espera unos segundos y vuelve a intentarlo.",
      apiKeyEmpty: "❌ La API Key no puede estar vacía. Revisa la pestaña de Ajustes o consulta la guía del usuario.",
      unknownProvider: "❌ El proveedor indicado no está registrado ({provider}). Verifica la configuración en la pestaña de Ajustes.",
      unknownInstallMode: "❌ Modo de instalación no reconocido ({mode}). Por favor, elige una de las opciones del menú.",
      unknownProtectedAction: "❌ Acción protegida no reconocida ({action}). Si el problema persiste, contacta con soporte."
    }),

    /** Notificaciones efímeras que aparecen en la esquina inferior de la pantalla. */
    toasts: Object.freeze({
      syncTitle: "✅ Sincronización completada",
      syncComplete: "Se han actualizado {records} registros con éxito.",
      syncConnectingTitle: "⏳ Conectando...",
      syncConnecting: "Conectando con {provider}...",
      syncDownloadingTitle: "📥 Descargando...",
      syncDownloading: "Descargando transacciones y actualizando panel...",
      dashboardTitle: "📈 Dashboard actualizado",
      dashboardRefreshed: "El panel ya muestra los datos más recientes."
    })
  });

  /**
   * Motor de plantillas avanzado para interpolar variables dinámicas en los textos.
   * Aplica formato humano a los números (ej. 15000 -> 15.000) automáticamente.
   *
   * @param {string} template - La cadena de texto original.
   * @param {Object} values - Diccionario de variables.
   * @return {string} Texto final inyectado.
   */
  const formatText = (template, values) => {
    if (typeof template !== "string") return "";

    return Object.keys(values || {}).reduce((text, key) => {
      let value = values[key];

      // Si la variable es un número, le aplicamos formato legible (con separador de miles)
      if (typeof value === "number") {
        value = value.toLocaleString("es-ES");
      }

      return text.replace(new RegExp(`\\{${key}\\}`, "g"), value);
    }, template);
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