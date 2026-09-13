/**
 * ============================================================================
 * 20_Mailer.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Notificaciones y Correo Transaccional
 * Responsabilidad: Enviar correos electrónicos corporativos en HTML con las claves
 * de activación y las dos opciones de instalación para el MVP de SERVEIX.
 * ============================================================================
 */

const Mailer = (function () {

  /**
   * Envía un correo HTML profesional al comprador con su clave y las dos opciones de instalación.
   * Utiliza GmailApp nativo o MailApp sin dependencias de terceros.
   *
   * @param {string} email Correo del comprador.
   * @param {string} company Nombre del cliente o empresa.
   * @param {string} module Módulo adquirido (ej. "STEL_ORDER").
   * @param {string} licenseKey Clave comercial generada.
   * @return {boolean}
   */
  function sendLicenseEmail(email, company, module, licenseKey) {
    if (!email || typeof email !== "string" || email.indexOf("@") === -1) {
      return false;
    }

    try {
      const cfg = (typeof ServerConfig !== "undefined" && ServerConfig.get)
        ? ServerConfig.get()
        : { templates: {}, supportEmail: "soporte@serveix.me", website: "https://www.serveix.me" };

      const templates = cfg.templates || {};
      const sheetCopyUrl = templates.stelOrderSpreadsheetCopyUrl || "https://docs.google.com";
      const codeUrl = templates.stelOrderCodeUrl || "https://raw.githubusercontent.com/Sergiqueral/Dashboard/modulo-stel-order/21_StelOrderAdapter.js";
      const supportEmail = cfg.supportEmail || "soporte@serveix.me";

      const moduleName = (module || "STEL_ORDER").toUpperCase().replace("_", " ");
      const subject = `🚀 Tu Licencia del Conector ${moduleName} (10 €) · SERVEIX`;
      const cleanCompany = (company || "").trim();
      const greeting = cleanCompany ? `Hola ${cleanCompany},` : "¡Hola!";

      const htmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
          
          <!-- Encabezado Corporativo -->
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 2px solid #f1f5f9; padding-bottom: 16px;">
            <span style="display: inline-block; padding: 6px 14px; background-color: #007da5; color: #ffffff; border-radius: 6px; font-weight: bold; font-size: 13px; letter-spacing: 0.5px;">SERVEIX</span>
            <span style="display: inline-block; padding: 6px 14px; background-color: #0f172a; color: #38bdf8; border-radius: 6px; font-weight: bold; font-size: 13px;">🦍 Conector ${moduleName}</span>
          </div>

          <h2 style="color: #0f172a; margin-bottom: 6px; font-size: 22px; text-align: center;">¡Gracias por tu compra!</h2>
          <p style="text-align: center; color: #0284c7; font-weight: 600; font-size: 14px; margin-top: 0; margin-bottom: 20px;">
            Dashboard Financiero para Google Sheets
          </p>

          <p style="font-size: 15px; line-height: 1.6; color: #475569;">
            ${greeting} Aquí tienes tu clave de licencia oficial de por vida para el <b>Conector ${moduleName}</b>. A continuación te explicamos las dos formas fáciles que tienes para empezar a usarlo:
          </p>

          <!-- Tarjeta de Licencia -->
          <div style="margin: 24px 0; padding: 20px; background-color: #f0f9ff; border: 2px dashed #0284c7; border-radius: 8px; text-align: center;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; font-weight: bold; margin-bottom: 6px;">Tu Clave Oficial de Activación</div>
            <div style="font-size: 24px; font-family: monospace; font-weight: bold; color: #0284c7; letter-spacing: 2px;">${licenseKey}</div>
          </div>

          <!-- OPCIÓN 1 -->
          <div style="margin-top: 24px; padding: 18px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
            <div style="display: flex; align-items: center; margin-bottom: 8px;">
              <span style="background-color: #0284c7; color: white; font-size: 12px; font-weight: bold; padding: 3px 8px; border-radius: 4px; margin-right: 8px;">OPCIÓN 1</span>
              <strong style="color: #0f172a; font-size: 15px;">Añadir el conector a tu Dashboard actual (Copiar y Pegar)</strong>
            </div>
            <p style="font-size: 13px; color: #64748b; margin: 4px 0 12px 0;">
              <b>Ideal si ya tienes datos en tu Dashboard</b> y no quieres perder nada de tu configuración.
            </p>
            <ol style="font-size: 13.5px; line-height: 1.7; color: #334155; margin: 0; padding-left: 20px;">
              <li>Abre tu Dashboard Financiero en Google Sheets.</li>
              <li>Ve al menú superior: <b>Extensiones > Apps Script</b>.</li>
              <li>A la izquierda, pulsa en el botón <b>+</b> (Añadir un archivo) y selecciona <b>Secuencia de comandos</b>.</li>
              <li>Nómbralo exactamente: <code>21_StelOrderAdapter</code></li>
              <li>Copia el código del conector desde <a href="${codeUrl}" target="_blank" style="color: #0284c7; font-weight: bold; text-decoration: underline;">este enlace del archivo fuente</a> y pégalo reemplazando lo que haya. Pulsa <b>Guardar</b> (disco).</li>
              <li>Vuelve a tu hoja de cálculo, recarga la página (F5) y pulsa en el menú <b>🚀 Conectores ERP y Ofertas...</b> (o <b>Superadmin > Activar Licencia</b>) para introducir tu clave.</li>
            </ol>
          </div>

          <!-- OPCIÓN 2 -->
          <div style="margin-top: 20px; padding: 18px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
            <div style="display: flex; align-items: center; margin-bottom: 8px;">
              <span style="background-color: #10b981; color: white; font-size: 12px; font-weight: bold; padding: 3px 8px; border-radius: 4px; margin-right: 8px;">OPCIÓN 2</span>
              <strong style="color: #0f172a; font-size: 15px;">Obtener un nuevo Google Sheet con STEL Order ya preinstalado</strong>
            </div>
            <p style="font-size: 13px; color: #64748b; margin: 4px 0 12px 0;">
              <b>Ideal si prefieres no tocar código</b> o quieres empezar desde una hoja completamente nueva.
            </p>
            <ol style="font-size: 13.5px; line-height: 1.7; color: #334155; margin: 0; padding-left: 20px;">
              <li>Haz clic en el siguiente botón para generar tu copia directa del Google Sheet:</li>
              <div style="margin: 14px 0; text-align: center;">
                <a href="${sheetCopyUrl}" target="_blank" style="display: inline-block; padding: 10px 20px; background-color: #10b981; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px;">
                  📋 Hacer una Copia del Dashboard con STEL Order
                </a>
              </div>
              <li>Si tenías datos en la versión gratuita, simplemente copia y pega los datos de tus hojas anteriores en las correspondientes de tu nueva copia.</li>
              <li>Introduce tu clave <code>${licenseKey}</code> y tu API Key de STEL Order en la hoja para iniciar la sincronización.</li>
            </ol>
          </div>

          <!-- Aviso Legal Obligatorio -->
          <div style="margin-top: 24px; padding: 14px; background-color: #f8fafc; border-radius: 8px; font-size: 12px; color: #64748b; line-height: 1.5; border-left: 3px solid #007da5;">
            ⚖️ <b>Aviso legal y de responsabilidad:</b> Este conector y la plantilla de Google Sheets han sido desarrollados íntegramente por SERVEIX de forma independiente. SERVEIX es Solution Partner de STEL Order. No es un producto oficial de STEL Order ni cuenta con su soporte directo. STEL Order no se responsabiliza del mantenimiento ni de los datos en esta plantilla. Soporte técnico ofrecido exclusivamente por SERVEIX.
          </div>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
            SERVEIX · Sergio Queral Tolos<br/>
            Soporte oficial: <a href="mailto:${supportEmail}" style="color: #007da5; text-decoration: none;">${supportEmail}</a> · <a href="${cfg.website || 'https://www.serveix.me'}" style="color: #007da5; text-decoration: none;">www.serveix.me</a>
          </p>
        </div>
      `;

      const plainText = `${greeting}\n\nAquí tienes tu clave oficial de por vida para el Conector ${moduleName}: ${licenseKey}\n\nOPCIÓN 1 (Copiar y Pegar el archivo):\n1. Abre tu Dashboard en Google Sheets.\n2. Ve a Extensiones > Apps Script.\n3. Añade un archivo de secuencia de comandos llamado 21_StelOrderAdapter.\n4. Pega el código de: ${codeUrl}\n5. Guarda y activa tu clave en el menú.\n\nOPCIÓN 2 (Plantilla nueva preinstalada):\nHaz una copia completa desde: ${sheetCopyUrl}\n\nSoporte: ${supportEmail} | www.serveix.me\nSERVEIX`;

      const mailApp = (typeof GmailApp !== "undefined" && typeof GmailApp.sendEmail === "function")
        ? GmailApp
        : (typeof MailApp !== "undefined" && typeof MailApp.sendEmail === "function" ? MailApp : null);

      if (mailApp) {
        mailApp.sendEmail(email, subject, plainText, {
          name: "SERVEIX · Licencias y Conectores",
          replyTo: supportEmail,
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
