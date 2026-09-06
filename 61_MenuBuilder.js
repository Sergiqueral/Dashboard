/** Catálogo y construcción del menú de usuario. */
const MENU_CATALOG = Object.freeze([
  Object.freeze({
    type: "main",
    items: Object.freeze([
      Object.freeze({ textKey: "sync", handler: "uiSyncProvider" }),
      Object.freeze({ textKey: "dashboard", handler: "refreshDashboard" })
    ])
  }),
  Object.freeze({
    type: "submenu",
    textKey: "superadmin",
    items: Object.freeze([
      Object.freeze({ textKey: "install", handler: "uiInstallSystem", condition: () => !isSystemInstalled() }),
      Object.freeze({ textKey: "repair", handler: "uiRepairSystem", condition: () => isSystemInstalled() }),
      Object.freeze({ textKey: "reconfigure", handler: "uiReconfigureSystem", condition: () => isSystemInstalled() }),
      Object.freeze({ textKey: "reset", handler: "uiResetData", condition: () => isSystemInstalled() }),
      Object.freeze({ textKey: "uninstall", handler: "uiUninstallSystem", condition: () => isSystemInstalled() })
    ])
  })
]);

function createMenu() {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu(UI_TEXT.menu.mainLabel);

  MENU_CATALOG.forEach(group => {
    if (group.type === 'submenu') {
      const submenu = ui.createMenu(UI_TEXT.menu[group.textKey]);
      group.items.forEach(item => {
        if (item.condition && !item.condition()) return;
        submenu.addItem(UI_TEXT.menu[item.textKey], item.handler);
      });
      menu.addSubMenu(submenu);
    } else {
      group.items.forEach(item => {
        if (item.condition && !item.condition()) return;
        menu.addItem(UI_TEXT.menu[item.textKey], item.handler);
      });
    }
  });

  menu.addToUi();
}
