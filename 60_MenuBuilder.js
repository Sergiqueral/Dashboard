/**
 * ============================================================================
 * 60_MenuBuilder.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Catálogo y construcción del menú de usuario dinámico y contextual.
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 * ============================================================================
 */

const MenuBuilder = (function () {

  // Resolutor seguro para comprobar el estado de la instalación
  const isInstalled = () => typeof Core !== "undefined" && Core.isSystemInstalled
    ? Core.isSystemInstalled()
    : false;

  const isCorrupted = () => typeof Core !== "undefined" && Core.isSystemCorrupted
    ? Core.isSystemCorrupted()
    : false;

  // Resolutor seguro para saber si hay un proveedor de datos conectado
  const hasProvider = () => typeof Core !== "undefined" && Core.hasActiveProvider
    ? Core.hasActiveProvider()
    : false;

  // Resuelve el proveedor activo sin lanzar excepciones
  const getActiveProvider_ = () => {
    if (typeof ProviderGateway === "undefined") return null;
    try {
      return ProviderGateway.getProvider();
    } catch (e) {
      return null;
    }
  };

  /**
   * Catálogo declarativo del menú.
   * Define la estructura y las condiciones de visibilidad de cada opción.
   */
  const MENU_CATALOG = Object.freeze([
    // ========================================================================
    // ESTADO: NO INSTALADO O DAÑADO
    // ========================================================================
    Object.freeze({
      type: "item",
      textKey: "install",
      handler: "uiInstallSystem",
      condition: () => !isInstalled() && !isCorrupted()
    }),
    Object.freeze({
      type: "item",
      textKey: "repairInstall",
      handler: "uiRepairSystem",
      condition: () => !isInstalled() && isCorrupted()
    }),

    // ========================================================================
    // ESTADO: INSTALADO (OPERACIONES PRINCIPALES)
    // ========================================================================
    Object.freeze({
      type: "item",
      textKey: "dashboard",
      handler: "uiRefreshDashboard",
      condition: () => isInstalled()
    }),
    Object.freeze({
      type: "item",
      textKey: "connectProvider",
      handler: "uiReconfigureSystem",
      // Instalación limpia: sistema activo pero sin ERP conectado
      condition: () => isInstalled() && !hasProvider()
    }),
    Object.freeze({
      type: "item",
      textKey: "sync",
      getLabel: (textDict) => {
        const prov = getActiveProvider_();
        if (prov && prov.label && typeof UiText !== "undefined" && UiText.format) {
          return UiText.format(textDict.syncDynamic || "🔁 Sincronizar {provider}", { provider: prov.label });
        }
        return textDict.sync || "🔁 Sincronizar datos";
      },
      handler: "uiSyncProvider",
      condition: () => isInstalled() && hasProvider()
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
      condition: () => isInstalled() && typeof ProviderGateway !== "undefined" && !ProviderGateway.isProviderUnlocked("STEL_ORDER")
    }),
    Object.freeze({
      type: "item",
      textKey: "manageLicense",
      handler: "uiManageLicense",
      condition: () => isInstalled() && typeof ProviderGateway !== "undefined" && ProviderGateway.isProviderUnlocked("STEL_ORDER")
    }),
    Object.freeze({
      type: "item",
      textKey: "infoModal",
      handler: "uiShowInfoModal"
    }),

    // ========================================================================
    // SUBMENÚ DE MANTENIMIENTO Y SISTEMA
    // ========================================================================
    Object.freeze({
      type: "submenu",
      textKey: "maintenance",
      condition: () => isInstalled(),
      items: Object.freeze([
        Object.freeze({ textKey: "diagnose", handler: "uiDiagnoseSystem" }),
        Object.freeze({ textKey: "repair", handler: "uiRepairSystem" }),
        Object.freeze({ textKey: "resetFormats", handler: "uiResetFormats" }),
        Object.freeze({ textKey: "configApiKey", handler: "uiConfigureApiKey", condition: () => hasProvider() }),
        Object.freeze({ textKey: "reconfigure", handler: "uiReconfigureSystem" }),
        Object.freeze({ textKey: "reset", handler: "uiResetData", condition: () => hasProvider() }),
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
            // 2. Filtrado a nivel de sub-ítem
            if (item.condition && !item.condition()) return;
            const itemLabel = typeof item.getLabel === "function" ? item.getLabel(textDict) : (textDict[item.textKey] || item.textKey);
            submenu.addItem(itemLabel, item.handler);
          });

          menu.addSubMenu(submenu);

        } else if (node.type === "item") {
          // 3. Pintado de ítem individual en la raíz
          const itemLabel = typeof node.getLabel === "function" ? node.getLabel(textDict) : (textDict[node.textKey] || node.textKey);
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