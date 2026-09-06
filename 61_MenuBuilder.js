/**
 * 61_MenuBuilder.js
 * Catálogo y construcción del menú de usuario dinámico.
 */

const MENU_CATALOG = Object.freeze([
  // ESTADO: DESINSTALADO
  // Muestra un único botón en la raíz si el sistema no existe
  Object.freeze({
    type: "item",
    textKey: "install",
    handler: "uiInstallSystem",
    condition: () => !isSystemInstalled()
  }),

  // ESTADO: INSTALADO
  // Operaciones diarias en la raíz
  Object.freeze({
    type: "item",
    textKey: "sync",
    handler: "uiSyncProvider",
    condition: () => isSystemInstalled()
  }),
  Object.freeze({
    type: "item",
    textKey: "dashboard",
    handler: "refreshDashboard",
    condition: () => isSystemInstalled()
  }),

  // Submenú protegido de infraestructura
  Object.freeze({
    type: "submenu",
    textKey: "superadmin",
    condition: () => isSystemInstalled(),
    items: Object.freeze([
      Object.freeze({ textKey: "repair", handler: "uiRepairSystem" }),
      Object.freeze({ textKey: "reconfigure", handler: "uiReconfigureSystem" }),
      Object.freeze({ textKey: "reset", handler: "uiResetData" }),
      Object.freeze({ textKey: "uninstall", handler: "uiUninstallSystem" })
    ])
  })
]);

function createMenu() {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu(UI_TEXT.menu.mainLabel);

  MENU_CATALOG.forEach(node => {
    // 1. Filtrado a nivel de nodo principal
    if (node.condition && !node.condition()) return;

    if (node.type === "submenu") {
      const submenu = ui.createMenu(UI_TEXT.menu[node.textKey]);
      node.items.forEach(item => {
        // 2. Filtrado a nivel de sub-ítem (por si hiciera falta en el futuro)
        if (item.condition && !item.condition()) return;
        submenu.addItem(UI_TEXT.menu[item.textKey], item.handler);
      });
      menu.addSubMenu(submenu);
    } else if (node.type === "item") {
      // 3. Pintado de ítem individual en la raíz
      menu.addItem(UI_TEXT.menu[node.textKey], node.handler);
    }
  });

  menu.addToUi();
}
