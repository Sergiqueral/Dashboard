/**
 * ============================================================================
 * 60_MenuBuilder.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Catálogo y construcción del menú de usuario dinámico.
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 * ============================================================================
 */

const MenuBuilder = (function () {

  // Resolutor seguro para comprobar el estado de la instalación
  const isInstalled = () => typeof Core !== "undefined" && Core.isSystemInstalled
    ? Core.isSystemInstalled()
    : (typeof isSystemInstalled !== "undefined" ? isSystemInstalled() : false);

  // Resolutor seguro para saber si hay un proveedor de datos conectado (las instalaciones limpias no lo tienen)
  const hasProvider = () => typeof Core !== "undefined" && Core.hasActiveProvider
    ? Core.hasActiveProvider()
    : false;

  /**
   * Catálogo declarativo del menú.
   * Define la estructura y las condiciones de visibilidad de cada opción.
   */
  const MENU_CATALOG = Object.freeze([
    // ========================================================================
    // ESTADO: DESINSTALADO
    // Muestra un único botón en la raíz si el sistema no existe
    // ========================================================================
    Object.freeze({
      type: "item",
      textKey: "install",
      handler: "uiInstallSystem",
      condition: () => !isInstalled()
    }),

    // ========================================================================
    // ESTADO: INSTALADO
    // Operaciones diarias en la raíz
    // ========================================================================
    Object.freeze({
      type: "item",
      textKey: "connectProvider",
      handler: "uiReconfigureSystem",
      // Instalación limpia: sistema activo pero sin ERP conectado todavía
      condition: () => isInstalled() && !hasProvider()
    }),
    Object.freeze({
      type: "item",
      textKey: "sync",
      handler: "uiSyncProvider",
      condition: () => isInstalled() && hasProvider()
    }),
    Object.freeze({
      type: "item",
      textKey: "dashboard",
      handler: "uiRefreshDashboard", // Wrapper de UI con confirmación y aviso de resultado
      condition: () => isInstalled()
    }),
    Object.freeze({
      type: "item",
      textKey: "classifyFlowTypes",
      handler: "uiClassifyFlowTypes",
      condition: () => isInstalled()
    }),
    Object.freeze({
      type: "item",
      textKey: "unlockStelOrder",
      handler: "uiActivateLicense",
      condition: () => typeof ProviderGateway !== "undefined" && !ProviderGateway.isProviderUnlocked("STEL_ORDER")
    }),
    Object.freeze({
      type: "item",
      textKey: "infoModal",
      handler: "uiShowInfoModal"
    }),

    // ========================================================================
    // SUBMENÚ PROTEGIDO DE INFRAESTRUCTURA
    // ========================================================================
    Object.freeze({
      type: "submenu",
      textKey: "superadmin",
      condition: () => isInstalled(),
      items: Object.freeze([
        Object.freeze({ textKey: "repair", handler: "uiRepairSystem" }),
        Object.freeze({ textKey: "resetFormats", handler: "uiResetFormats" }),
        // Con proveedor se ofrece "Cambiar proveedor"; sin él ya existe "Conectar proveedor" en la raíz
        Object.freeze({ textKey: "reconfigure", handler: "uiReconfigureSystem", condition: () => hasProvider() }),
        Object.freeze({ textKey: "reset", handler: "uiResetData" }),
        Object.freeze({ textKey: "migrateData", handler: "uiMigrateData" }),
        Object.freeze({ textKey: "uninstall", handler: "uiUninstallSystem" })
      ])
    }),

    // ========================================================================
    // MENÚ MAESTRO DE CONTROL SERVEIX (Modular: solo activo si existe LicenseServer)
    // ========================================================================
    Object.freeze({
      type: "submenu",
      textKey: "serveixAdmin",
      condition: () => typeof LicenseServer !== "undefined",
      items: Object.freeze([
        Object.freeze({ textKey: "issueLicense", handler: "uiAdminIssueLicense" }),
        Object.freeze({ textKey: "openLicenses", handler: "uiAdminOpenLicensesSheet" })
      ])
    })
  ]);

  /**
   * PÚBLICA: Orquesta la construcción del menú interpretando el catálogo.
   * Falla silenciosamente en entornos headless (triggers de tiempo, etc.).
   */
  function build() {
    try {
      const ui = SpreadsheetApp.getUi();
      // Enlace dinámico a UiText
      const textDict = typeof UiText !== "undefined" && UiText.menu ? UiText.menu : {};

      const mainLabel = textDict.mainLabel || "Panel Financiero";
      const menu = ui.createMenu(mainLabel);

      MENU_CATALOG.forEach(node => {
        // 1. Filtrado a nivel de nodo principal
        if (node.condition && !node.condition()) return;

        if (node.type === "submenu") {
          const subLabel = textDict[node.textKey] || node.textKey;
          const submenu = ui.createMenu(subLabel);

          node.items.forEach(item => {
            // 2. Filtrado a nivel de sub-ítem (por si hiciera falta en el futuro)
            if (item.condition && !item.condition()) return;
            const itemLabel = textDict[item.textKey] || item.textKey;
            submenu.addItem(itemLabel, item.handler);
          });

          menu.addSubMenu(submenu);

        } else if (node.type === "item") {
          // 3. Pintado de ítem individual en la raíz
          const itemLabel = textDict[node.textKey] || node.textKey;
          menu.addItem(itemLabel, node.handler);
        }
      });

      menu.addToUi();
    } catch (error) {
      // Entorno sin interfaz interactiva (ej. Trigger ejecutado por el servidor)
      console.warn("MenuBuilder.build ignorado: Entorno headless detectado.", error.message);
    }
  }

  // Revelamos únicamente el constructor del menú
  return Object.freeze({
    build
  });
})();