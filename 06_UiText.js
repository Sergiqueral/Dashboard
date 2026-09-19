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
      menuMarketplace: "🚀 Conectores ERP y Ofertas...",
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
      installExternalModule: "🔑 Activar Licencia de Módulo",
      menuConnectModule: "🚀 Conectores ERP y Ofertas...",
      serveixAdmin: "🔐 SERVEIX Control",
      issueLicense: "🔑 Emitir Clave de Licencia",
      openLicenses: "📋 Ver Base de Licencias",
    }),

    /** Textos para ventanas emergentes, confirmaciones y avisos. */
    dialogs: Object.freeze({
      // Instalación
      installTitle: "🚀 Instalación del Dashboard",
      installQuestion:
        "Vas a iniciar la instalación del sistema base.\n\n¿Deseas continuar y crear las hojas necesarias?",
      installDone: "✅ Dashboard instalado",
      installFailed: "❌ Error durante la instalación",
      installSuccessClean: "El Dashboard se ha instalado correctamente.",

      // Selección del modo de instalación
      installModeTitle: "🚀 Modo de instalación",
      installModePrompt:
        "Elige el modo de instalación escribiendo su número. Las opciones disponibles se detectan automáticamente:",
      installModeCleanLabel: "Instalación limpia",
      installModeCleanDesc:
        "Sin datos ni proveedor. Lo configurarás tú más adelante.",
      installModeDemoLabel: "Datos de ejemplo",
      installModeDemoDesc:
        "Crea una empresa demo completa («InnovaCloud Soluciones S.L.») con más de 1 año de vida para probar el sistema: 43 ventas, 24 compras y gastos, nóminas, tesorería y matrices de cashflow.",
      installModeInvalid: "Opción no válida. Se ha cancelado la instalación.",
      installCleanDoneTitle: "✅ Instalación limpia completada",
      installCleanDoneMessage:
        "El Dashboard está instalado y listo para usar.\n\n💡 ¿Utilizas un software de facturación o ERP? Puedes conectar tus facturas y cobros automáticamente consultando los conectores disponibles en el menú «🚀 Conectores ERP y Ofertas» o en https://www.serveix.me.",

      // Asistentes Modales Visuales en HTML (Onboarding y Proveedores)
      installModalTitle: "Asistente de Instalación del Dashboard",
      installModalSubtitle:
        "Selecciona cómo deseas inicializar tu panel de control de tesorería y finanzas:",
      installModalInstalling: "Instalando sistema...",
      installModalCleanBadge: "Comenzar desde cero",
      installModalCleanTitle: "Instalación en Blanco",
      installModalCleanDesc:
        "Estructura completa de tesorería y finanzas sin datos ficticios ni proveedor. Ideal para introducir tus datos manualmente o conectar tu software más adelante.",
      installModalCleanButton: "🌱 Comenzar en Blanco",
      installModalDemoBadge: "Recomendado para Evaluar",
      installModalDemoTitle: "Empresa Demo (InnovaCloud 1 año)",
      installModalDemoDesc:
        "Crea una empresa demo para probar el sistema con más de 1 año de actividad («InnovaCloud Soluciones S.L.»): 43 facturas de ventas, 24 compras y gastos, 5 nóminas con pagas extra, 6 cuentas bancarias con conciliación y previsión de tesorería a 12 meses. Perfecto para evaluar todos los gráficos, widgets CFO y alertas sin configurar nada.",
      installModalDemoButton: "🧪 Instalar Empresa Demo",
      installModalMarketplaceBadge: "Sincronización Automática",
      installModalMarketplaceTitle: "Conectores ERP y Extensiones Oficiales",
      installModalMarketplaceDesc:
        "Conecta tu software de facturación (STEL Order, Holded, etc.) para descargar tus facturas y cobros en tiempo real.",
      installModalMarketplaceButton: "🛒 Explorar Catálogo de Conectores",
      installModalPasswordLabel: "Contraseña Maestra de Seguridad",
      installModalPasswordBadge: "Opcional pero Recomendada",
      installModalPasswordDesc:
        "Protege el Dashboard contra desinstalaciones accidentales, borrado de fórmulas y reseteo no autorizado si compartes esta hoja con otros usuarios.",
      installModalPasswordPlaceholder:
        "Escribe una contraseña maestra o déjala vacía...",
      installModalPasswordHelp:
        "Si la dejas en blanco, cualquier usuario con acceso de edición al documento podrá realizar operaciones de mantenimiento.",
      installModalStelTitle: "STEL Order (Conector Oficial SERVEIX)",
      installModalStelBadge: "10 € / Licencia Requerida",
      installModalStelDesc:
        "Sincroniza en tiempo real tus facturas, recibos de clientes, proveedores y tesorería directamente desde tu cuenta de STEL Order.",
      installModalStelWarning:
        "Requiere adquirir la licencia oficial por 10 € (pago único de por vida con soporte) en serveix.me o introducir una clave de licencia válida si ya dispones de una.",
      installModalStelButton: "🦍 Instalar con datos de STEL Order",
      installModalStelBuyButton: "🛒 Comprar Licencia (10 €)",

      providerModalTitle: "🔌 Conectar o Cambiar Proveedor de Datos",
      providerModalSubtitle:
        "Selecciona el origen de transacciones para tu Dashboard financiero:",
      providerModalConfiguring: "Configurando proveedor...",
      providerModalCleanBadge: "Modo Manual",
      providerModalCleanTitle: "Sistema Vacío (Sin Conector)",
      providerModalCleanDesc:
        "Desconecta el proveedor activo y gestiona tus transacciones manualmente sin sincronización externa.",
      providerModalCleanButton: "🌱 Desconectar Proveedor",
      providerModalActiveBadge: "Activo Actualmente",
      providerModalLicensedBadge: "Licencia Activa",
      providerModalLockedBadge: "Requiere Licencia",

      // Marketplace y Opciones de Conexión Unificadas
      marketplaceHeaderTitle: "🚀 Conectores ERP y Opciones de Conexión",
      marketplaceHeaderSubtitle:
        "Configura tu origen de datos o sincroniza tus facturas y cobros automáticamente.",
      marketplaceQuickOptionsTitle: "Opciones Directas de Conexión",
      marketplaceQuickBadge: "⚡ Inicio Rápido",
      marketplaceManualTitle: "📝 Continuar sin proveedor (Datos Manuales)",
      marketplaceManualDesc:
        "Gestiona tus transacciones contables manualmente en las pestañas del libro con total privacidad y sin conexiones externas.",
      marketplaceManualButton: "📝 Usar Datos Manuales",
      marketplaceTestTitle: "🧪 Conectar ERP de pruebas",
      marketplaceTestDesc:
        "Simula sincronizaciones automáticas en tiempo real con datos de demostración para evaluar de inmediato el Dashboard.",
      marketplaceTestButton: "🧪 Conectar ERP de pruebas",
      marketplaceCommercialSectionTitle:
        "🛒 Conectores ERP y Extensiones Oficiales",

      // Instalación y entrega de módulos externos (Connectors / Marketplace)
      installModuleTitle: "🔑 Activar Licencia de Conector ERP",
      installModulePrompt:
        "Introduce tu clave de licencia comercial de SERVEIX (ej. SERVEIX-XXXX-XXXX) para activar el conector:\n\n👉 Si aún no dispones de una clave, puedes adquirirla en: https://www.serveix.me\n\n💡 Modo de evaluación: Puedes escribir TEST-0000-0000-0000 para activar el conector en modo pruebas.\n\n⚖️ Aviso: Desarrollo independiente de SERVEIX. No es un software oficial del ERP ni cuenta con su soporte directo.\n\nEscribe tu clave a continuación:",
      installModuleSuccess: "🎉 ¡Módulo activado con éxito en este Dashboard!",
      installModuleConfigureApiKeyPrompt:
        "¿Deseas configurar tu API Key ahora para sincronizar tus transacciones?",
      installModuleFailed:
        "No se pudo activar el conector:\n\n{error}\n\n👉 Puedes obtener o revisar tu licencia en: https://www.serveix.me",
      installModuleConnecting:
        "Validando licencia con SERVEIX y activando conector...",
      installModuleHelpTitle: "🚀 Catálogo de Conectores ERP",
      installModuleHelpMessage:
        "Conecta tu software de facturación con el Dashboard mediante los conectores desarrollados por SERVEIX.\n\nPuedes consultar los módulos disponibles y adquirir tu licencia comercial en https://www.serveix.me.\n\nUna vez recibas tu clave por correo electrónico, actívala desde el menú «🚀 Conectores ERP y Ofertas».",

      // Credenciales y Licenciamiento
      apiKeyTitle: "🔑 API KEY activa",
      apiKeyPrompt: "Introduce las credenciales de acceso de tu proveedor:",
      licenseTitle: "🔑 Licencia de Módulo ERP",
      licenseRequiredPrompt:
        "La versión gratuita te permite usar el Dashboard con datos manuales o de prueba.\n\nPara sincronizar con la API de tu software de facturación, adquiere el conector desarrollado por SERVEIX en https://www.serveix.me (pago único de por vida con actualizaciones):\n\nSi ya tienes tu clave de licencia de SERVEIX, escríbela a continuación:\n\n💡 Atajo de test: TEST-0000-0000-0000",
      licenseSuccessTitle: "🎉 ¡Módulo Desbloqueado!",
      licenseSuccessMessage:
        "Licencia de conector activada de por vida con derecho a actualizaciones. Ya puedes configurar tu API Key.",
      licenseTestSuccessTitle: "🧪 ¡Licencia de Test Activada!",
      licenseTestSuccessMessage:
        "Se ha activado el conector en modo pruebas con la clave TEST-0000-0000-0000. El conector queda desbloqueado.",
      licenseInvalidTitle: "⚠️ Clave no válida",
      licenseInvalidMessage:
        "La clave introducida no es válida. Puedes conseguir tu clave en https://www.serveix.me.",
      licenseStatusTitle: "🔑 Estado de Licencia de Módulo",
      licenseStatusActiveMessage:
        "Estado: ✅ ACTIVADA DE POR VIDA\nClave: {key}\nDesarrollador: SERVEIX\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de licencia por otra, escríbela a continuación:",
      licenseStatusTestActiveMessage:
        "Estado: ✅ ACTIVA (MODO TEST / DESARROLLO)\nClave: {key}\nDesarrollador: SERVEIX\nDerecho a actualizaciones: SÍ\n\nSi deseas reemplazar tu clave de test por una clave comercial definitiva, escríbela a continuación:",
      licenseUnchangedTitle: "Licencia sin cambios",
      licenseUnchangedMessage: "Se conserva tu licencia activa actual.",
      legalDisclaimerAcceptPrompt:
        "¿Aceptas estos términos legales y de deslinde de responsabilidad para continuar con la conexión API?",

      // Configuración de API Key
      apiKeyConfigTitle: "🔑 Configuración de API Key",
      apiKeyConfigPrompt:
        "Proveedor activo: {provider}\nAPI Key actual: {maskedKey}\n\nIntroduce una nueva API Key para actualizarla (o pulsa Cancelar para no cambiarla):",
      apiKeyConfigSuccess:
        "✅ Credenciales actualizadas correctamente para {provider}.",

      // Diagnóstico
      diagnosticTitle: "🔍 Diagnóstico de Salud del Sistema",

      // Seguridad y Autorización
      authorizationTitle: "🔒 CONTRASEÑA",
      authorizationPrompt: "Esta es una acción protegida.\n\n{action}",
      accessDeniedTitle: "❌ Acceso denegado",
      accessDeniedMessage:
        "La contraseña introducida es incorrecta. Vuelve a intentarlo.",
      setPasswordTitle: "🔒 Crear contraseña (Opcional)",
      setPasswordPrompt:
        "Crea una contraseña maestra para proteger acciones críticas (Opcional: pulsa Cancelar o déjala en blanco para omitir):",
      setPasswordEmpty:
        "Se ha omitido la contraseña maestra. Las acciones críticas solicitarán confirmación estándar.",
      confirmPasswordTitle: "🔒 Confirmar contraseña",
      confirmPasswordPrompt:
        "Vuelve a escribir la misma contraseña para confirmarla:",
      passwordMismatch:
        "Las contraseñas no coinciden. Se ha cancelado la instalación.",

      // Sincronización inicial (tras instalar/reparar)
      initialSyncQuestion:
        "¿Deseas descargar los datos de {provider} ahora para poblar el Dashboard?",
      initialSyncDoneTitle: "✅ Sincronización completada",
      initialSyncDoneMessage:
        "Se han importado {records} registros desde {provider} y el Dashboard está actualizado.",
      initialSyncFailedTitle: "⚠️ Sincronización pendiente",
      initialSyncFailedMessage:
        "La instalación terminó bien, pero hubo un problema al sincronizar: {error}.\n\nRevisa tus credenciales en Ajustes y vuelve a intentarlo desde el menú «Sincronizar proveedor activo».",

      // Restablecimiento visual
      resetFormatsTitle: "🖌️ Restablecer formato",
      resetFormatsPrompt:
        "Se restaurará el diseño original de todas las hojas del Dashboard.\n\nNo perderás información: tus datos, fórmulas, semillas y entradas manuales se conservarán intactos.\n\n¿Deseas continuar?",
      resetFormatsDoneTitle: "✅ Formato restablecido",
      resetFormatsDoneMessage:
        "El diseño de las hojas ha vuelto a su estado original sin afectar a tus datos.",

      // Limpieza de datos
      resetTitle: "⚠️ BORRAR DATOS",
      resetPrompt:
        "Se eliminarán permanentemente todos los datos importados del ERP (las hojas que creaste a mano están a salvo).\n\nPara confirmar, escribe exactamente: BORRAR DATOS",
      resetDoneTitle: "✅ Datos eliminados",
      resetDoneMessage:
        "El sistema ha vaciado correctamente todos los datos importados.",
      nothingToResetTitle: "ℹ️ Acción no disponible",
      nothingToResetMessage:
        "El Dashboard todavía no está instalado, por lo que no hay datos que borrar.",

      // Migración entre Dashboards
      migrateTitle: "📦 Migrar datos desde otro Dashboard",
      migratePrompt:
        "Pega el enlace (URL) o ID de tu Dashboard anterior para importar automáticamente tus tablas manuales (Gastos Fijos, Bancos, Equipo, Ajustes):",
      migrateConfirmTitle: "⚠️ Confirmar Importación",
      migrateConfirmPrompt:
        "Se van a importar los datos del Dashboard anterior a este documento.\n\nLas filas de tus hojas operativas serán actualizadas con los valores importados.\n\n¿Deseas continuar?",
      migrateInvalidUrl:
        "No se pudo acceder al documento indicado. Comprueba que el enlace sea correcto y que tu cuenta de Google tenga permisos de lectura.",
      migrateSuccessTitle: "✅ Migración Completada",
      migrateSuccessMessage:
        "Se han transferido con éxito tus datos:\n\n{details}\n\nEl Dashboard ha sido recalculado automáticamente.",

      // Desinstalación
      uninstallTitle: "🛑 BORRAR TODO: ACCIÓN IRREVERSIBLE",
      uninstallPrompt:
        "Vas a eliminar el Dashboard completo. Esta acción no se puede deshacer.\n\n💥 Qué se destruye: Hojas del sistema, configuraciones, formatos y datos vinculados.\n🛡️ Qué se conserva: Únicamente las hojas y pestañas que hayas creado tú manualmente.\n\nSi entiendes las consecuencias, escribe exactamente: BORRAR TODO",
      uninstallSecurityPrompt:
        "Para desinstalar el sistema necesitas privilegios de Administrador.\nPor favor, introduce tu contraseña.",
      uninstallKeepLicenseTitle: "🔑 Conservar Licencia Comercial",
      uninstallKeepLicensePrompt:
        "Se ha detectado una licencia comercial de conector activa en este documento.\n\n¿Deseas CONSERVAR tu licencia para futuras instalaciones en este archivo?\n\n• Pulsa [SÍ] para conservarla (Recomendado). Si vuelves a instalar el Dashboard, tus conectores seguirán desbloqueados.\n• Pulsa [NO] para borrarla por completo junto con el resto del sistema.",
      uninstallDoneTitle: "✅ Dashboard desinstalado",
      uninstallDoneMessage:
        "El Dashboard y sus configuraciones se han eliminado correctamente. Tus hojas manuales se conservan intactas.",
      alreadyUninstalledTitle: "ℹ️ Acción no disponible",
      alreadyUninstalledMessage:
        "El Dashboard no se encuentra en este documento, ya está desinstalado.",

      // Confirmaciones de operaciones diarias
      refreshDashboardTitle: "📈 Actualizar Dashboard",
      refreshDashboardPrompt:
        "Se recalculará visualmente todo el panel (KPIs y tesorería) usando los datos que tienes ahora mismo en las hojas.\n\nEsta operación no modifica tus datos, pero puede tardar unos segundos.\n\n¿Deseas continuar?",
      syncConfirmTitle: "🔁 Sincronizar datos",
      syncConfirmPrompt:
        "Se descargarán los datos más recientes de {provider} para actualizar el Dashboard.\n\nEsto reemplazará el contenido actual de Ventas, Compras, Abonos y Gastos (se creará una copia de seguridad automática por precaución).\n\n¿Deseas continuar?",

      // Prevención de errores
      alreadyInstalledTitle: "ℹ️ El Dashboard ya está activo",
      alreadyInstalledMessage:
        "El sistema ya está funcionando. Ve al menú y utiliza «Actualizar Dashboard», «Reparar estructura» o «Cambiar proveedor» según lo que necesites.",

      // Estado sin proveedor conectado (instalación limpia)
      noProviderTitle: "🔌 Sin proveedor conectado",
      noProviderMessage:
        "Actualmente no tienes ningún origen de datos vinculado. Ve al menú y selecciona «Conectar proveedor» para configurarlo.",
      repairNoProviderDoneTitle: "✅ Operación completada",
      repairNoProviderDoneMessage:
        "Las hojas del Dashboard se han reconstruido con éxito.\n\nComo no hay proveedor conectado, recuerda usar «Conectar proveedor» cuando quieras bajar datos reales.",
      repairDoneTitle: "✅ Reparación completada",
      repairDoneMessage:
        "Las hojas del Dashboard se han reconstruido con éxito.\n\nPara actualizar los datos con tu ERP, ve al menú y haz clic en «Sincronizar datos».",
      reconfigureDoneTitle: "✅ Proveedor actualizado",
      reconfigureDoneMessage:
        "Te has conectado correctamente a {provider}.\n\nSe han limpiado los datos anteriores. Para descargar la nueva información, ejecuta «Sincronizar datos».",

      // Clasificación de Tipo de Flujo
      classifyFlowTypesTitle: "🗂️ Clasificación de Flujo de Caja",
      classifyFlowTypesPrompt:
        "El sistema buscará palabras clave en el Concepto de tus Gastos Fijos e Ingresos Recurrentes para asignarles automáticamente un «Tipo de Flujo» si la celda está vacía.\n\nLas filas que ya clasificaste no se tocarán.\n\n¿Deseas continuar?",
      classifyFlowTypesNothingToDo:
        "ℹ️ No hay nada que clasificar. Todas tus partidas ya tienen un Tipo de Flujo asignado. Puedes cambiarlas a mano usando los desplegables de las celdas.",
      classifyFlowTypesDone:
        "✅ Se han clasificado {count} partidas automáticamente:\n\n{details}\n\nPor favor, revisa la columna «Tipo de Flujo» y usa los desplegables si necesitas corregir alguna.",
    }),

    /** Mensajes de excepciones para capturar errores de ejecución. */
    errors: Object.freeze({
      syncInProgress:
        "⏳ Ya hay una sincronización en curso. Espera unos segundos y vuelve a intentarlo.",
      apiKeyEmpty:
        "❌ La API Key no puede estar vacía. Revisa la pestaña de Ajustes o consulta la guía del usuario.",
      unknownProvider:
        "❌ El proveedor indicado no está registrado ({provider}). Verifica la configuración en la pestaña de Ajustes.",
      unknownInstallMode:
        "❌ Modo de instalación no reconocido ({mode}). Por favor, elige una de las opciones del menú.",
      unknownProtectedAction:
        "❌ Acción protegida no reconocida ({action}). Si el problema persiste, contacta con soporte.",
      titles: Object.freeze({
        auth: "Acceso denegado",
        rateLimit: "Límite de la API alcanzado",
        server: "El proveedor no responde",
        network: "Error de conexión",
        timeout: "Tiempo de ejecución agotado",
        validation: "Datos inesperados del proveedor",
        rollbackFailed: "Error crítico: revisa los datos manualmente",
        default: "Error de sincronización",
      }),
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
      dashboardRefreshed: "El panel ya muestra los datos más recientes.",
      settingsVisibilityChangedTitle: "Ajustes",
      settingsVisibilityChanged:
        "Visibilidad actualizada. Pulsa «📈 Actualizar Dashboard» en el menú para aplicar los cambios visuales.",
      manualModeTitle: "📝 Modo Manual",
      manualModeActive:
        "Modo manual activo: introduce tus ventas, gastos y finanzas directamente en las pestañas del libro.",
      testProviderTitle: "🧪 ERP de Pruebas",
      testProviderAlreadyActive:
        "El ERP de pruebas ya está activo. Pulsa «Sincronizar datos» en el menú para actualizar.",
      testProviderConnected:
        "Conectado al ERP de pruebas. Ya puedes sincronizar transacciones simuladas.",
      legalDisclaimerCancelledTitle: "Aviso Legal",
      legalDisclaimerCancelled:
        "Sincronización cancelada. Debes aceptar las condiciones legales para conectar mediante API.",
    }),
  });

  const DEFAULT_LOCALE = "es-ES";
  const TEMPLATE_VAR_REGEX = /\{([a-zA-Z0-9_]+)\}/g;

  /**
   * Resuelve el locale dinámico y normalizado del entorno o configuración.
   * Prioridad de resolución:
   * 1. Session.getActiveUserLocale() de Google Apps Script.
   * 2. SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetLocale().
   * 3. Fallback inyectado explícitamente como argumento.
   * 4. CONFIG.defaults.locale (si CONFIG está disponible en el entorno global).
   * 5. Fallback estándar a DEFAULT_LOCALE ("es-ES").
   *
   * @param {string} [fallbackLocale] - Locale opcional para fallback en caso de no resolverse del entorno.
   * @returns {string} Código de locale BCP 47 (ej. "es-ES", "es-MX", "en-US").
   */
  const resolveLocale = (fallbackLocale) => {
    try {
      if (
        typeof Session !== "undefined" &&
        typeof Session.getActiveUserLocale === "function"
      ) {
        const userLocale = Session.getActiveUserLocale();
        if (userLocale) {
          return String(userLocale).replace(/_/g, "-");
        }
      }
    } catch (e) {}

    try {
      if (
        typeof SpreadsheetApp !== "undefined" &&
        typeof SpreadsheetApp.getActiveSpreadsheet === "function"
      ) {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        if (ss && typeof ss.getSpreadsheetLocale === "function") {
          const ssLocale = ss.getSpreadsheetLocale();
          if (ssLocale) {
            return String(ssLocale).replace(/_/g, "-");
          }
        }
      }
    } catch (e) {}

    if (fallbackLocale) {
      return String(fallbackLocale).replace(/_/g, "-");
    }

    if (
      typeof CONFIG !== "undefined" &&
      CONFIG.defaults &&
      CONFIG.defaults.locale
    ) {
      return String(CONFIG.defaults.locale).replace(/_/g, "-");
    }

    return DEFAULT_LOCALE;
  };

  /**
   * Formatea un número según las normas del locale activo.
   *
   * @param {number} value - Número a formatear.
   * @param {Intl.NumberFormatOptions} [options] - Opciones de formateo.
   * @param {string} [customLocale] - Código de locale opcional para forzar formateo específico.
   * @returns {string}
   */
  const formatNumber = (value, options, customLocale) => {
    if (typeof value !== "number" || isNaN(value)) return String(value || "");
    const locale = customLocale || resolveLocale();
    return value.toLocaleString(locale, options);
  };

  /**
   * Motor de plantillas optimizado en una sola pasada (Single-pass Regex O(N))
   * para interpolar variables dinámicas en los textos.
   * Aplica formato humano a los números automáticamente según el locale activo.
   *
   * @param {string} template - La cadena de texto original.
   * @param {Object} values - Diccionario de variables.
   * @param {string} [customLocale] - Código de locale opcional para forzar formateo específico.
   * @return {string} Texto final inyectado.
   */
  const formatText = (template, values, customLocale) => {
    if (typeof template !== "string") return "";
    if (!values || typeof values !== "object") return template;

    let activeLocale = null;

    return template.replace(TEMPLATE_VAR_REGEX, (match, key) => {
      if (Object.prototype.hasOwnProperty.call(values, key)) {
        let value = values[key];
        if (typeof value === "number") {
          if (!activeLocale) activeLocale = customLocale || resolveLocale();
          return value.toLocaleString(activeLocale);
        }
        return value !== undefined && value !== null ? String(value) : "";
      }
      return match;
    });
  };

  /**
   * Genera los nombres abreviados o completos de los 12 meses según el locale activo.
   * Utiliza el API nativo Intl.DateTimeFormat (motor V8) con fallback seguro en español.
   *
   * @param {string} [customLocale] - Código de locale opcional (ej: "es-ES", "en-US").
   * @param {"short"|"long"|"narrow"} [format="short"] - Longitud deseada del nombre del mes.
   * @return {Array<string>} Lista de 12 meses formateados y capitalizados.
   */
  const getMonthNames = (customLocale, format = "short") => {
    const locale = customLocale || resolveLocale();
    try {
      if (
        typeof Intl !== "undefined" &&
        typeof Intl.DateTimeFormat === "function"
      ) {
        const formatter = new Intl.DateTimeFormat(locale, { month: format });
        const names = [];
        for (let m = 0; m < 12; m++) {
          const d = new Date(2026, m, 15);
          let name = formatter.format(d);
          name = name.replace(/\.+$/, "");
          name = name.charAt(0).toUpperCase() + name.slice(1);
          names.push(name);
        }
        return names;
      }
    } catch (e) {}

    return [
      "Ene",
      "Feb",
      "Mar",
      "Abr",
      "May",
      "Jun",
      "Jul",
      "Ago",
      "Sep",
      "Oct",
      "Nov",
      "Dic",
    ];
  };

  // Exponemos el diccionario y las funciones formateadoras en un solo objeto global "UiText"
  return Object.freeze({
    menu: DICTIONARY.menu,
    dialogs: DICTIONARY.dialogs,
    errors: DICTIONARY.errors,
    toasts: DICTIONARY.toasts,
    format: formatText,
    formatNumber,
    resolveLocale,
    getMonthNames,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.UiText = UiText;
}
