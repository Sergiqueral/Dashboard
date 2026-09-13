/**
 * ============================================================================
 * 50_AdminMenu.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Interfaz de Usuario y Menú para el Programador (SERVEIX)
 * Responsabilidad: Crear los menús nativos en el Google Sheet de Sergio Queral
 * para emitir claves, ver bases de datos y gestionar la valla de anuncios.
 * ============================================================================
 */

const AdminMenu = (function () {

  /**
 * Construye el menú de administración al abrir el Google Sheet.
 */
  function buildMenu() {
    try {
      const ui = SpreadsheetApp.getUi();

      // 1. Menú de Despliegue (Le he añadido un nombre al menú)
      ui.createMenu("🌐")
        .addItem("🌐 Instrucciones de Despliegue Web App", "uiAdminShowDeploymentInfo")
        .addToUi();

      // 2. Menú de Control de licencias
      ui.createMenu("🔐 Licencias")
        .addItem("🔑 Emitir licencia manual", "uiAdminIssueLicense")
        .addSeparator()
        .addItem("📋 Hoja de licencias", "uiAdminOpenLicensesSheet")
        .addToUi();

      // 3. Menú de Control de anuncios (Añadido el .addToUi() que faltaba)
      ui.createMenu("📢 Anuncios")
        .addItem("📋 Hoja de anuncios", "uiAdminOpenBillboardSheet")
        .addItem("🔄 Restaurar anuncios predeterminados", "uiAdminRestoreBillboard")
        .addToUi();

    } catch (err) {
      console.warn("No se pudo construir el menú de administración (posible ejecución no interactiva):", err);
    }
  }

  /**
   * Diálogo para emitir una licencia manualmente a un cliente.
   */
  function uiAdminIssueLicense() {
    const ui = SpreadsheetApp.getUi();

    // 1. Preguntar email
    const emailResp = ui.prompt(
      "🔑 Emitir Licencia SERVEIX",
      "Introduce el correo electrónico del cliente comprador:",
      ui.ButtonSet.OK_CANCEL
    );
    if (emailResp.getSelectedButton() !== ui.Button.OK) return;

    const email = emailResp.getResponseText().trim();
    if (!email || email.indexOf("@") === -1) {
      ui.alert("⚠️ Email no válido", "Debes introducir una dirección de correo válida.", ui.ButtonSet.OK);
      return;
    }

    // 2. Preguntar nombre / empresa
    const companyResp = ui.prompt(
      "🔑 Emitir Licencia SERVEIX",
      "Nombre de la empresa o cliente (opcional):",
      ui.ButtonSet.OK_CANCEL
    );
    const company = companyResp.getSelectedButton() === ui.Button.OK
      ? companyResp.getResponseText().trim()
      : "";

    // 3. Preguntar módulo
    const moduleResp = ui.prompt(
      "🔑 Módulo a Emitir",
      "Introduce el identificador del módulo (por defecto: STEL_ORDER):",
      ui.ButtonSet.OK_CANCEL
    );
    const module = (moduleResp.getSelectedButton() === ui.Button.OK && moduleResp.getResponseText().trim())
      ? moduleResp.getResponseText().trim().toUpperCase()
      : "STEL_ORDER";

    // 4. Preguntar si se envía email automáticamente
    const sendEmailResp = ui.alert(
      "📧 Envío Automático",
      `¿Deseas enviar el correo con la clave a ${email} ahora mismo desde Gmail?`,
      ui.ButtonSet.YES_NO
    );
    const shouldSendEmail = sendEmailResp === ui.Button.YES;

    // Emisión en la base de datos
    const license = LicenseDatabase.issueLicense(email, company, module, "Emisión manual SERVEIX");

    let emailSent = false;
    if (shouldSendEmail && typeof Mailer !== "undefined") {
      emailSent = Mailer.sendLicenseEmail(email, company, module, license.key);
    }

    const mensaje =
      "🎉 ¡LICENCIA GENERADA CON ÉXITO!\n" +
      "--------------------------------------------------\n" +
      "• ID Registro: " + (license.id || "N/A") + "\n" +
      "• Clave: " + license.key + "\n" +
      "• Módulo: " + license.module + "\n" +
      "• Cliente: " + license.email + " " + (license.company ? "(" + license.company + ")" : "") + "\n" +
      "• Email enviado: " + (emailSent ? "✅ SÍ (Automático a su bandeja)" : "⚠️ No enviado") + "\n" +
      "• Fecha de emisión: " + (license.createdAt || license.emissionDate) + "\n\n" +
      (emailSent
        ? "El cliente ya ha recibido el email corporativo con los 4 pasos de activación."
        : "Copia la clave anterior y facilítasela al cliente para que la active en su Dashboard.");

    ui.alert("Licencia Emitida", mensaje, ui.ButtonSet.OK);
  }

  function uiAdminOpenLicensesSheet() {
    const sheet = LicenseDatabase.getOrCreateSheet();
    SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(sheet);
  }

  function uiAdminOpenBillboardSheet() {
    const sheet = BillboardPublisher.getOrCreateSheet();
    SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(sheet);
  }

  function uiAdminRestoreBillboard() {
    const ui = SpreadsheetApp.getUi();
    const resp = ui.alert(
      "📢 Restaurar Anuncios",
      "¿Deseas poblar la hoja de anuncios con el catálogo predeterminado de SERVEIX?",
      ui.ButtonSet.YES_NO
    );
    if (resp === ui.Button.YES) {
      const sheet = BillboardPublisher.getOrCreateSheet();
      BillboardPublisher.populateDefaultBillboard(sheet);
      ui.alert("Catálogo Restaurado", "Se han insertado los anuncios predeterminados.", ui.ButtonSet.OK);
    }
  }

  function uiAdminShowDeploymentInfo() {
    const ui = SpreadsheetApp.getUi();
    const mensaje =
      "🌐 DESPLIEGUE COMO WEB APP (PARA SERVICIO REMOTO)\n" +
      "--------------------------------------------------\n" +
      "Para que los Dashboards de los clientes puedan comunicarse con este servidor desde otros PCs:\n\n" +
      "1. En el editor de Apps Script, pulsa en «Implementar» > «Nueva implementación».\n" +
      "2. Tipo: «Aplicación web».\n" +
      "3. Ejecutar como: «Yo» (tu cuenta de Google).\n" +
      "4. Quién tiene acceso: «Cualquiera» (Anyone).\n" +
      "5. Copia la URL generada (/exec).\n" +
      "6. Esa URL es la que se configura en el Dashboard del cliente para validaciones.\n\n" +
      "Estado del Servidor: OPERATIVO";

    ui.alert("Despliegue Web App", mensaje, ui.ButtonSet.OK);
  }

  return Object.freeze({
    buildMenu,
    uiAdminIssueLicense,
    uiAdminOpenLicensesSheet,
    uiAdminOpenBillboardSheet,
    uiAdminRestoreBillboard,
    uiAdminShowDeploymentInfo
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.AdminMenu = AdminMenu;
}

// ============================================================================
// DISPARADORES GLOBALES
// ============================================================================

function onOpen(e) {
  AdminMenu.buildMenu();
}

function uiAdminIssueLicense() {
  AdminMenu.uiAdminIssueLicense();
}

function uiAdminOpenLicensesSheet() {
  AdminMenu.uiAdminOpenLicensesSheet();
}

function uiAdminOpenBillboardSheet() {
  AdminMenu.uiAdminOpenBillboardSheet();
}

function uiAdminRestoreBillboard() {
  AdminMenu.uiAdminRestoreBillboard();
}

function uiAdminShowDeploymentInfo() {
  AdminMenu.uiAdminShowDeploymentInfo();
}
