/**
 * ============================================================================
 * 20_Mailer.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Notificaciones y Correo Transaccional
 * Responsabilidad: Enviar correos electrónicos corporativos en HTML con las claves
 * de activación y las instrucciones de uso tras una venta o emisión manual.
 * ============================================================================
 */

const Mailer = (function () {

  /**
   * Envía un correo HTML profesional al comprador con su clave y los pasos de activación.
   * Utiliza GmailApp nativo o MailApp sin dependencias de terceros.
   *
   * @param {string} email
   * @param {string} company
   * @param {string} module
   * @param {string} licenseKey
   * @return {boolean}
   */
  function sendLicenseEmail(email, company, module, licenseKey) {
    if (!email || typeof email !== "string" || email.indexOf("@") === -1) {
      return false;
    }

    try {
      const moduleName = (module || "STEL_ORDER").toUpperCase().replace("_", " ");
      const subject = `🚀 Tu Licencia Comercial del Conector ${moduleName} · SERVEIX`;
      const cleanCompany = (company || "").trim();
      const greeting = cleanCompany ? `Hola ${cleanCompany},` : "¡Hola!";

      const htmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 2px solid #f1f5f9; padding-bottom: 16px;">
            <span style="display: inline-block; padding: 6px 14px; background-color: #007da5; color: #ffffff; border-radius: 6px; font-weight: bold; font-size: 13px; letter-spacing: 0.5px;">SERVEIX</span>
            <span style="display: inline-block; padding: 6px 14px; background-color: #0f172a; color: #38bdf8; border-radius: 6px; font-weight: bold; font-size: 13px;">🔑 Conector ${moduleName}</span>
          </div>

          <h2 style="color: #0f172a; margin-bottom: 8px; font-size: 22px; text-align: center;">¡Gracias por tu compra!</h2>
          <p style="text-align: center; color: #0284c7; font-weight: 600; font-size: 14px; margin-top: 0; margin-bottom: 20px;">
            Soluciones de Control Financiero y Tesorería
          </p>

          <p style="font-size: 15px; line-height: 1.6; color: #475569;">
            ${greeting} Aquí tienes tu clave de licencia oficial de por vida para activar el <b>Conector ${moduleName}</b> en tu Dashboard Financiero de Google Sheets.
          </p>

          <div style="margin: 28px 0; padding: 20px; background-color: #f0f9ff; border: 2px dashed #0284c7; border-radius: 8px; text-align: center;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; font-weight: bold; margin-bottom: 6px;">Tu Clave de Activación de Por Vida</div>
            <div style="font-size: 24px; font-family: monospace; font-weight: bold; color: #0284c7; letter-spacing: 2px;">${licenseKey}</div>
          </div>

          <h3 style="color: #0f172a; font-size: 16px; margin-bottom: 8px;">🚀 Pasos para activarla en tu Google Sheet:</h3>
          <ol style="font-size: 14px; line-height: 1.8; color: #475569; padding-left: 20px;">
            <li>Abre tu Dashboard Financiero en <b>Google Sheets</b> en cualquier ordenador.</li>
            <li>En el menú superior, pulsa en <b>🚀 Conectores ERP y Ofertas...</b> (o <b>Superadmin > Activar Licencia</b>).</li>
            <li>Introduce tu clave <code>${licenseKey}</code> y pulsa <b>Aceptar</b>.</li>
            <li>El Dashboard validará tu clave con el servidor de SERVEIX e instalará el conector de forma inmediata para sincronizar tus transacciones.</li>
          </ol>

          <div style="margin-top: 24px; padding: 14px; background-color: #f8fafc; border-radius: 8px; font-size: 12px; color: #64748b; line-height: 1.5; border-left: 3px solid #007da5;">
            ⚖️ <b>Aviso legal y de responsabilidad:</b> Este conector y la plantilla de Google Sheets han sido desarrollados íntegramente por SERVEIX de forma independiente. No es un producto oficial del proveedor de tu software de gestión ni cuenta con su soporte técnico directo. El mantenimiento y soporte son gestionados de forma exclusiva por SERVEIX.
          </div>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
            SERVEIX · Sergio Queral Tolos<br/>
            Soporte oficial: <a href="mailto:soporte@serveix.me" style="color: #007da5; text-decoration: none;">soporte@serveix.me</a> · <a href="https://www.serveix.me" style="color: #007da5; text-decoration: none;">www.serveix.me</a>
          </p>
        </div>
      `;

      const plainText = `${greeting}\n\nAquí tienes tu clave de licencia oficial de por vida para el Conector ${moduleName}: ${licenseKey}\n\nPasos de activación:\n1. Abre tu Dashboard en Google Sheets.\n2. Pulsa en el menú «🚀 Conectores ERP y Ofertas...» o «Activar Licencia».\n3. Introduce tu clave ${licenseKey} y pulsa Aceptar.\n\nSoporte: soporte@serveix.me | www.serveix.me\nSERVEIX`;

      if (typeof GmailApp !== "undefined" && typeof GmailApp.sendEmail === "function") {
        GmailApp.sendEmail(email, subject, plainText, {
          name: "SERVEIX · Licencias y Conectores",
          replyTo: "soporte@serveix.me",
          htmlBody: htmlBody
        });
        return true;
      } else if (typeof MailApp !== "undefined" && typeof MailApp.sendEmail === "function") {
        MailApp.sendEmail(email, subject, plainText, {
          name: "SERVEIX · Licencias y Conectores",
          replyTo: "soporte@serveix.me",
          htmlBody: htmlBody
        });
        return true;
      }
    } catch (err) {
      console.error("Error al enviar email transaccional:", err);
    }

    return false;
  }

  return Object.freeze({
    sendLicenseEmail
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.Mailer = Mailer;
}

