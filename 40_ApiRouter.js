/**
 * ============================================================================
 * 40_ApiRouter.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Enrutador HTTP y Endpoints Web App (doGet / doPost)
 * Responsabilidad: Atender peticiones remotas de Dashboards clientes y pasarelas
 * de pago (validación, entrega de módulos, anuncios y webhooks).
 * ============================================================================
 */

const ApiRouter = (function () {

  /**
   * Procesa peticiones HTTP entrantes (GET o POST) y devuelve ContentService TextOutput en JSON.
   *
   * @param {Object} e - Objeto de evento de Apps Script.
   * @return {GoogleAppsScript.Content.TextOutput}
   */
  function handleRequest(e) {
    try {
      const params = extractParams_(e);
      const action = (params.action || params.type || "health").trim();

      // 1. COMPROBACIÓN DE SALUD / ESTADO DEL SERVIDOR
      if (action === "health" || action === "ping" || action === "status") {
        return jsonResponse_({
          success: true,
          service: "SERVEIX Master Control & License Server",
          version: typeof ServerConfig !== "undefined" ? ServerConfig.version : "2.3.0",
          status: "ONLINE",
          timestamp: new Date().toISOString()
        });
      }

      // 2. CONSULTA DEL CATÁLOGO DE ANUNCIOS Y OFERTAS (VALLA PUBLICITARIA DINÁMICA)
      if (action === "getBillboard" || action === "getAds" || action === "billboard") {
        const catalog = (typeof BillboardPublisher !== "undefined")
          ? BillboardPublisher.getBillboardCatalog()
          : [];

        return jsonResponse_({
          success: true,
          catalog: catalog,
          total: catalog.length,
          timestamp: new Date().toISOString()
        });
      }

      // 3. VALIDACIÓN DE LICENCIA (Sin entrega de código)
      if (action === "validate" || action === "checkLicense") {
        const key = params.key || params.licenseKey;
        const sheetId = params.sheetId || params.spreadsheetId || "";
        const email = params.email || "";
        const module = params.module || params.moduleId || "STEL_ORDER";

        if (!key) {
          return jsonResponse_({ success: false, reason: "MISSING_KEY", message: "Falta el parámetro 'key'." });
        }

        const result = (typeof LicenseDatabase !== "undefined")
          ? LicenseDatabase.validateAndActivate(key, sheetId, email, module)
          : { success: false, message: "Base de datos no inicializada." };

        return jsonResponse_(result);
      }

      // 4. ENTREGA DINÁMICA DEL MÓDULO (PLUGIN DELIVERY)
      if (action === "fetchModule" || action === "getModule") {
        const key = params.key || params.licenseKey;
        const sheetId = params.sheetId || params.spreadsheetId || "";
        const email = params.email || "";
        const targetModule = (params.module || params.moduleId || "STEL_ORDER").toUpperCase().trim();

        if (!key) {
          return jsonResponse_({ success: false, reason: "MISSING_KEY", message: "Clave de licencia requerida para descargar el módulo." });
        }

        // Primero se valida y vincula la licencia
        const validation = (typeof LicenseDatabase !== "undefined")
          ? LicenseDatabase.validateAndActivate(key, sheetId, email, targetModule)
          : { success: false, message: "Base de datos no inicializada." };

        if (!validation.success) {
          return jsonResponse_(validation);
        }

        // Verificamos que el módulo exista en el repositorio
        if (typeof ModuleRepository === "undefined" || !ModuleRepository.hasModule(targetModule)) {
          return jsonResponse_({
            success: false,
            reason: "MODULE_NOT_FOUND",
            message: `El módulo ${targetModule} no está disponible en este servidor.`
          });
        }

        const moduleCode = ModuleRepository.getModuleCode(targetModule);
        const meta = ModuleRepository.getModuleMetadata(targetModule);

        return jsonResponse_({
          success: true,
          module: targetModule,
          version: meta ? meta.version : "2.3.0",
          code: moduleCode,
          message: `Módulo ${targetModule} autorizado y descargado con éxito de por vida.`
        });
      }

      // 5. WEBHOOK AUTOMÁTICO DE COMPRA (Stripe / LemonSqueezy / Checkout Web)
      if (action === "webhook_checkout" || action === "webhook") {
        const customerEmail = params.customer_email || params.email || (params.data && params.data.object && params.data.object.customer_email);
        const customerName = params.customer_name || params.name || (params.data && params.data.object && params.data.object.customer_name) || "";
        const targetModule = (params.module || "STEL_ORDER").toUpperCase().trim();

        if (!customerEmail) {
          return jsonResponse_({ success: false, message: "Email del comprador no encontrado en el payload del webhook." });
        }

        const license = (typeof LicenseDatabase !== "undefined")
          ? LicenseDatabase.issueLicense(customerEmail, customerName, targetModule, "Venta Webhook Automática")
          : null;

        if (!license) {
          return jsonResponse_({ success: false, message: "Error al emitir licencia en la base de datos." });
        }

        // Envío del correo transaccional
        let emailSent = false;
        if (typeof Mailer !== "undefined") {
          emailSent = Mailer.sendLicenseEmail(customerEmail, customerName, targetModule, license.key);
        }

        return jsonResponse_({
          success: true,
          message: "Licencia emitida y enviada por correo automáticamente.",
          id: license.id,
          key: license.key,
          module: targetModule,
          email: license.email,
          emailSent: emailSent
        });
      }

      return jsonResponse_({
        success: false,
        message: `Acción '${action}' no reconocida por el servidor de licencias.`
      });

    } catch (err) {
      console.error("Error en ApiRouter.handleRequest:", err);
      return jsonResponse_({
        success: false,
        message: err.message || "Error interno del servidor."
      });
    }
  }

  /**
   * Extrae parámetros tanto de query string como del cuerpo POST (JSON o form).
   */
  function extractParams_(e) {
    if (!e) return {};
    const params = {};

    if (e.parameter) {
      Object.keys(e.parameter).forEach(k => {
        params[k] = e.parameter[k];
      });
    }

    if (e.postData && e.postData.contents) {
      try {
        const parsed = JSON.parse(e.postData.contents);
        Object.keys(parsed).forEach(k => {
          params[k] = parsed[k];
        });
      } catch (_) {
        // No es JSON, intentar URL encoded o mantener parámetros de query
      }
    }

    return params;
  }

  function jsonResponse_(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return Object.freeze({
    handleRequest
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.ApiRouter = ApiRouter;
}

// ============================================================================
// PUENTES GLOBALES PARA APPS SCRIPT WEB APP
// ============================================================================

function doGet(e) {
  if (typeof ApiRouter !== "undefined") {
    return ApiRouter.handleRequest(e);
  }
  return ContentService.createTextOutput(JSON.stringify({ success: false, message: "ApiRouter no disponible." }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  if (typeof ApiRouter !== "undefined") {
    return ApiRouter.handleRequest(e);
  }
  return ContentService.createTextOutput(JSON.stringify({ success: false, message: "ApiRouter no disponible." }))
    .setMimeType(ContentService.MimeType.JSON);
}
