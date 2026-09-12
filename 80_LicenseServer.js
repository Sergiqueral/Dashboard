/**
 * ============================================================================
 * 80_LicenseServer.js
 * Nivel: Servidor Maestro de Licencias (Serveix Control & Venta)
 * Responsabilidad: Emisión, almacenamiento, validación y revocación de licencias
 * del Módulo STEL Order.
 *
 * NOTA DE MODULARIDAD:
 * Este módulo es 100% independiente del motor del Dashboard. Puede residir en
 * este mismo archivo durante el MVP o extraerse a un Google Sheet exclusivo
 * de Control y Venta ("Serveix Master") sin romper ninguna otra parte del código.
 * ============================================================================
 */

const LicenseServer = (function () {

  const SHEET_NAME = "Licencias_Serveix";
  const COLUMNS = Object.freeze([
    "Clave_Licencia",
    "Email_Cliente",
    "Empresa_Cliente",
    "Fecha_Emision",
    "Estado",
    "ID_Spreadsheet",
    "Fecha_Activacion",
    "Notas"
  ]);

  /** Obtiene o crea con formato corporativo la hoja maestra de licencias. */
  function getOrCreateSheet_(ss) {
    const targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
    let sheet = targetSs.getSheetByName(SHEET_NAME);

    if (!sheet) {
      sheet = targetSs.insertSheet(SHEET_NAME);
      sheet.setTabColor("#0284c7");
      sheet.setHiddenGridlines(false);

      // Cabecera principal
      const titleRange = sheet.getRange("B2:I2");
      titleRange.merge();
      titleRange.setValue("🔐 PANEL MAESTRO DE CONTROL DE LICENCIAS · SERVEIX");
      titleRange.setBackground("#0f172a");
      titleRange.setFontColor("#ffffff");
      titleRange.setFontWeight("bold");
      titleRange.setFontSize(12);
      titleRange.setHorizontalAlignment("center");
      titleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(2, 40);

      // Cabeceras de columnas
      const headerRange = sheet.getRange(3, 2, 1, COLUMNS.length);
      headerRange.setValues([COLUMNS]);
      headerRange.setBackground("#e2e8f0");
      headerRange.setFontColor("#1e293b");
      headerRange.setFontWeight("bold");
      headerRange.setFontSize(9.5);
      headerRange.setVerticalAlignment("middle");
      sheet.setRowHeight(3, 28);
      headerRange.setBorder(true, true, true, true, true, true, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID);

      // Ajuste de columnas
      sheet.setColumnWidth(1, 20);   // Margen A
      sheet.setColumnWidth(2, 210);  // Clave Licencia
      sheet.setColumnWidth(3, 210);  // Email Cliente
      sheet.setColumnWidth(4, 190);  // Empresa Cliente
      sheet.setColumnWidth(5, 130);  // Fecha Emisión
      sheet.setColumnWidth(6, 110);  // Estado
      sheet.setColumnWidth(7, 260);  // ID Spreadsheet
      sheet.setColumnWidth(8, 140);  // Fecha Activación
      sheet.setColumnWidth(9, 240);  // Notas
    }

    return sheet;
  }

  /**
   * Genera una clave criptográfica legible en formato STEL-XXXX-XXXX-XXXX.
   * Utiliza caracteres sin ambigüedad visual (evita 0, O, 1, I).
   */
  function generateKey_() {
    const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    function randomBlock(len) {
      let res = "";
      for (let i = 0; i < len; i++) {
        res += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return res;
    }
    return `STEL-${randomBlock(4)}-${randomBlock(4)}-${randomBlock(4)}`;
  }

  /**
   * Envía un correo HTML profesional al comprador con su clave y los pasos de activación.
   * Utiliza GmailApp nativo sin costes de terceros.
   *
   * @param {string} email
   * @param {string} company
   * @param {string} licenseKey
   * @return {boolean}
   */
  function sendLicenseEmail_(email, company, licenseKey) {
    if (!email || typeof email !== "string" || email.indexOf("@") === -1) return false;
    try {
      const subject = "🦍 Tu Licencia Oficial del Módulo STEL Order · SERVEIX (Authorized Partner)";
      const cleanCompany = (company || "").trim();
      const greeting = cleanCompany ? `Hola ${cleanCompany},` : "¡Hola!";

      const htmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 2px solid #f1f5f9; padding-bottom: 16px;">
            <span style="display: inline-block; padding: 6px 14px; background-color: #007da5; color: #ffffff; border-radius: 6px; font-weight: bold; font-size: 13px; letter-spacing: 0.5px;">SERVEIX</span>
            <span style="display: inline-block; padding: 6px 14px; background-color: #282848; color: #FD6C00; border-radius: 6px; font-weight: bold; font-size: 13px;">🦍 STEL Order Partner</span>
          </div>
          <h2 style="color: #282848; margin-bottom: 8px; font-size: 22px; text-align: center;">¡Gracias por tu compra!</h2>
          <p style="text-align: center; color: #FD6C00; font-weight: 600; font-size: 14px; margin-top: 0; margin-bottom: 20px;">
            «Haz tu negocio y tu vida más fácil»
          </p>
          <p style="font-size: 15px; line-height: 1.6; color: #475569;">
            ${greeting} Aquí tienes tu clave de licencia oficial de por vida para activar el <b>Módulo STEL Order</b> en tu Dashboard Financiero.
          </p>
          <div style="margin: 28px 0; padding: 20px; background-color: #fffaf5; border: 2px dashed #FD6C00; border-radius: 8px; text-align: center;">
            <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; font-weight: bold; margin-bottom: 6px;">Tu Clave de Activación de Por Vida</div>
            <div style="font-size: 24px; font-family: monospace; font-weight: bold; color: #FD6C00; letter-spacing: 2px;">${licenseKey}</div>
          </div>
          <h3 style="color: #282848; font-size: 16px; margin-bottom: 8px;">🚀 Pasos para activarla en tu Google Sheet:</h3>
          <ol style="font-size: 14px; line-height: 1.8; color: #475569; padding-left: 20px;">
            <li>Abre tu Dashboard en <b>Google Sheets</b>.</li>
            <li>En el menú superior, pulsa en <b>🦍 Conectar STEL Order (Licencia)</b>.</li>
            <li>Introduce tu clave <code>${licenseKey}</code> y pulsa <b>Aceptar</b>.</li>
            <li>El sistema descargará e instalará el conector oficial al instante y podrás introducir tu API Key para sincronizar.</li>
          </ol>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
            SERVEIX · Authorized Partner de STEL Order (4,9/5 ⭐ con más de 3.000 reseñas)<br/>
            Soporte oficial: <a href="mailto:info@serveix.me" style="color: #007da5; text-decoration: none;">info@serveix.me</a> · <a href="https://www.serveix.me" style="color: #007da5; text-decoration: none;">www.serveix.me</a>
          </p>
        </div>
      `;

      const plainText = `${greeting}\n\nAquí tienes tu clave de licencia oficial para el Módulo STEL Order: ${licenseKey}\n\nActívala en el menú de tu Dashboard en Google Sheets (🦍 Conectar STEL Order).\n\nSERVEIX (Authorized Partner) · Soporte: info@serveix.me`;

      if (typeof GmailApp !== "undefined" && typeof GmailApp.sendEmail === "function") {
        GmailApp.sendEmail(email, subject, plainText, {
          name: "SERVEIX · STEL Order Partner",
          replyTo: "info@serveix.me",
          htmlBody: htmlBody
        });
        return true;
      } else if (typeof MailApp !== "undefined" && typeof MailApp.sendEmail === "function") {
        MailApp.sendEmail(email, subject, plainText, {
          name: "SERVEIX · STEL Order Partner",
          replyTo: "info@serveix.me",
          htmlBody: htmlBody
        });
        return true;
      }
    } catch (err) {
      console.error("Error al enviar email de licencia:", err);
    }
    return false;
  }

  /**
   * Emite una nueva licencia y la registra en la hoja maestra.
   *
   * @param {string} email - Email del comprador.
   * @param {string} company - Nombre de la empresa o cliente.
   * @param {string} notes - Notas internas (pedido, método de pago, etc.).
   * @param {Object} [options] - Opciones adicionales (ej. { sendEmail: true }).
   * @return {Object} Datos de la licencia emitida.
   */
  function issueLicense(email, company, notes, options) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateSheet_(ss);

    const key = generateKey_();
    const emissionDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+1", "yyyy-MM-dd HH:mm");

    const newRow = [
      key,
      (email || "").trim().toLowerCase(),
      (company || "").trim(),
      emissionDate,
      "EMITIDA",
      "", // ID_Spreadsheet inicial vacío
      "", // Fecha_Activacion inicial vacía
      notes || "Venta directa Serveix (10€)"
    ];

    const nextRow = Math.max(sheet.getLastRow() + 1, 4);
    const rowRange = sheet.getRange(nextRow, 2, 1, newRow.length);
    rowRange.setValues([newRow]);
    rowRange.setFontSize(9.5);
    rowRange.setVerticalAlignment("middle");
    sheet.setRowHeight(nextRow, 24);

    // Destacar la clave
    sheet.getRange(nextRow, 2).setFontWeight("bold").setFontColor("#0284c7");
    sheet.getRange(nextRow, 6).setBackground("#fef3c7").setFontColor("#92400e").setFontWeight("bold"); // EMITIDA en amarillo

    // Envío automático de email corporativo mediante GmailApp / MailApp
    const shouldSendEmail = !(options && options.sendEmail === false);
    let emailSent = false;
    if (shouldSendEmail && email) {
      emailSent = sendLicenseEmail_(email, company, key);
    }

    return {
      key,
      email,
      company,
      emissionDate,
      status: "EMITIDA",
      emailSent
    };
  }

  /**
   * Valida y activa una clave de licencia asociándola al Spreadsheet del cliente.
   *
   * @param {string} key - Clave a activar.
   * @param {string} spreadsheetId - ID del Spreadsheet del cliente.
   * @param {string} [userEmail] - Email del usuario que activa.
   * @return {{success: boolean, message: string, reason?: string}}
   */
  function validateAndActivate(key, spreadsheetId, userEmail) {
    if (!key || typeof key !== "string") {
      return { success: false, reason: "INVALID_KEY_FORMAT", message: "Formato de clave no válido." };
    }

    const cleanKey = key.trim().toUpperCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateSheet_(ss);

    const lastRow = sheet.getLastRow();
    if (lastRow < 4) {
      return { success: false, reason: "NOT_FOUND", message: "La clave no figura en la base de datos de Serveix." };
    }

    // Leemos las claves existentes (Columna B = índice 2)
    const dataRange = sheet.getRange(4, 2, lastRow - 3, COLUMNS.length);
    const values = dataRange.getValues();

    for (let i = 0; i < values.length; i++) {
      const rowKey = String(values[i][0]).trim().toUpperCase();

      if (rowKey === cleanKey) {
        const status = String(values[i][4]).trim().toUpperCase();
        const boundSheetId = String(values[i][5]).trim();
        const rowNum = 4 + i;

        if (status === "REVOCADA") {
          return {
            success: false,
            reason: "REVOKED",
            message: "Esta clave de licencia ha sido revocada. Contacta con info@serveix.me."
          };
        }

        // Si ya está activa en otro documento distinto
        if (status === "ACTIVA" && boundSheetId && spreadsheetId && boundSheetId !== spreadsheetId) {
          return {
            success: false,
            reason: "BOUND_TO_ANOTHER_SHEET",
            message: "Esta licencia ya está vinculada a otro documento de Google Sheets. Contacta con soporte para transferirla."
          };
        }

        // Si está emitida o ya vinculada al mismo documento -> Activar / Confirmar
        const activationDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+1", "yyyy-MM-dd HH:mm");

        // Actualizar hoja maestra
        sheet.getRange(rowNum, 6).setValue("ACTIVA").setBackground("#dcfce7").setFontColor("#166534").setFontWeight("bold");
        if (spreadsheetId && !boundSheetId) {
          sheet.getRange(rowNum, 7).setValue(spreadsheetId);
        }
        if (!values[i][6]) {
          sheet.getRange(rowNum, 8).setValue(activationDate);
        }

        return {
          success: true,
          message: "Licencia oficial verificada y activada con éxito de por vida.",
          key: cleanKey,
          email: values[i][1],
          company: values[i][2]
        };
      }
    }

    return {
      success: false,
      reason: "NOT_FOUND",
      message: "Clave no encontrada. Asegúrate de escribirla exactamente como te llegó por email."
    };
  }

  /**
   * Devuelve el código JavaScript oficial y empaquetado del conector STEL Order.
   * Permite que hojas limpias descarguen e instalen el módulo en 1 clic.
   */
  function getModuleCode_() {
    return `var StelOrderProvider = (function () {
  const SETTINGS = Object.freeze({
    pageSize: 500,
    maxPages: 100,
    rateLimits: Object.freeze({
      maxRequestsPerMinute: 60,
      maxRequestsPerDay: 300
    }),
    endpoints: Object.freeze({
      salesInvoices: "ordinaryInvoices",
      purchasesInvoices: "purchaseInvoices",
      refundsInvoices: "refundInvoices",
      salesReceipts: "ordinaryInvoiceReceipts",
      purchasesReceipts: "purchaseInvoiceReceipts",
      refundsReceipts: "refundInvoiceReceipts",
      expenses: "expenses"
    })
  });

  const PROVIDER_ID = "STEL_ORDER";

  function testConnection(credentials) {
    const endpoint = credentials.baseUrl + "/clients?start=0&limit=1";
    const payload = fetchStelApiWithTranslation_(endpoint, credentials, Date.now());
    if (!Array.isArray(payload)) {
      throw new SystemError("Stel Order devolvió una estructura irreconocible durante la prueba de conexión.", ErrorCodes.VALIDATION);
    }
    return true;
  }

  function fetchData(credentials, options) {
    const startedAt = Date.now();
    const historyMonths = (options && typeof options.syncHistoryMonths === "number") ? options.syncHistoryMonths : 24;
    const dateLimit = new Date();
    dateLimit.setMonth(dateLimit.getMonth() - historyMonths);
    dateLimit.setDate(1);
    dateLimit.setHours(0, 0, 0, 0);

    const isoDateFilter = typeof Utilities !== "undefined"
      ? Utilities.formatDate(dateLimit, "UTC", "yyyy-MM-dd'T'HH:mm:ss+0000")
      : dateLimit.toISOString().replace(/\\.\\d{3}Z$/, "+0000");

    const documentQuery = "start-date=" + encodeURIComponent(isoDateFilter);
    const receiptQuery = "start-payment-term-date=" + encodeURIComponent(isoDateFilter);
    const endpoints = SETTINGS.endpoints;

    const normalizeNum = Converters.normalizeNumber;
    const fiscalMap = {};
    const indexInvoicePage_ = (page) => {
      page.forEach(inv => {
        if (inv.id) {
          fiscalMap[inv.id] = {
            total: normalizeNum(inv.total || inv.amount || inv["total-amount"], 0),
            tax: normalizeNum(inv.tax || inv["tax-amount"] || inv["tax-total-amount"], 0),
            date: inv.date || inv["invoice-date"]
          };
        }
      });
      return [];
    };

    const fiscalResults = fetchStelMultiPaginated_([
      { endpoint: endpoints.salesInvoices, queryString: documentQuery, transformPage: indexInvoicePage_ },
      { endpoint: endpoints.purchasesInvoices, queryString: documentQuery, transformPage: indexInvoicePage_ },
      { endpoint: endpoints.refundsInvoices, queryString: documentQuery, transformPage: indexInvoicePage_ },
      { endpoint: endpoints.expenses, queryString: documentQuery, transformPage: page => page.map(expense => translateBasicRecord_(expense, "expenses")) }
    ], credentials, startedAt);
    const expenses = fiscalResults[3];

    const receiptResults = fetchStelMultiPaginated_([
      { endpoint: endpoints.salesReceipts, queryString: receiptQuery, transformPage: page => page.map(receipt => translateReceiptWithTax_(receipt, "sales", fiscalMap)) },
      { endpoint: endpoints.purchasesReceipts, queryString: receiptQuery, transformPage: page => page.map(receipt => translateReceiptWithTax_(receipt, "purchases", fiscalMap)) },
      { endpoint: endpoints.refundsReceipts, queryString: receiptQuery, transformPage: page => page.map(receipt => translateReceiptWithTax_(receipt, "refunds", fiscalMap)) }
    ], credentials, startedAt);

    return {
      sales: receiptResults[0],
      purchases: receiptResults[1],
      refunds: receiptResults[2],
      expenses: expenses
    };
  }

  function translateReceiptWithTax_(receipt, kind, fiscalMap) {
    const source = receipt || {};
    const normalizeNum = Converters.normalizeNumber;
    const buildRecord = Converters.buildCanonicalRecord;
    const thirdParty = source.customer || source.supplier || source["customer-name"] || source["supplier-name"] || "Desconocido";
    const parentId = source["original-element-id"];
    const parentInvoice = fiscalMap[parentId];
    const parentRef = source["full-reference"] || source.reference || (parentId ? ("ID-" + parentId) : ("ID-" + source.id));
    const receiptTotal = normalizeNum(source.total || source.amount || source["total-amount"], 0);
    let inferredTax = 0;
    if (parentInvoice && Math.abs(parentInvoice.total) > 0) {
      const ratio = Math.abs(receiptTotal) / Math.abs(parentInvoice.total);
      inferredTax = parentInvoice.tax * ratio;
    }
    const fiscalDate = (parentInvoice && parentInvoice.date) ? parentInvoice.date : (source.date || source["payment-term-date"]);

    return buildRecord({
      id: source.id,
      reference: parentRef,
      date: fiscalDate,
      concept: source.description || source.concept || source.observations || source["full-reference"] || "Recibo importado",
      rawTotal: receiptTotal,
      rawTax: inferredTax,
      paymentDate: source["payment-date"] || source.date,
      dueDate: source["payment-term-date"] || source.date,
      isPaid: Boolean(source.paid || source["is-paid"]),
      thirdParty,
      category: kind.toUpperCase(),
      status: "PROCESADO"
    }, kind, PROVIDER_ID);
  }

  function translateBasicRecord_(record, kind) {
    const source = record || {};
    const normalizeNum = Converters.normalizeNumber;
    const buildRecord = Converters.buildCanonicalRecord;
    const thirdParty = source.customer || source.supplier || source["customer-name"] || source["supplier-name"] || "Desconocido";
    const rawTotal = normalizeNum(source.total || source.amount || source["total-amount"], 0);
    const rawTax = normalizeNum(source.tax || source["tax-amount"] || source["tax-total-amount"], 0);

    return buildRecord({
      id: source.id,
      reference: source.reference || source["full-reference"] || ("ID-" + source.id),
      date: source.date || source["invoice-date"] || source["payment-term-date"],
      concept: source.description || source.concept || source.observations || source["full-reference"] || "Registro importado",
      rawTotal,
      rawTax,
      paymentDate: source["payment-date"] || source.date,
      dueDate: source["payment-term-date"] || source.date,
      isPaid: Boolean(source.paid || source["is-paid"]),
      thirdParty,
      category: kind.toUpperCase(),
      status: "PROCESADO"
    }, kind, PROVIDER_ID);
  }

  function fetchStelMultiPaginated_(endpointConfigs, credentials, startedAt) {
    const pageSize = SETTINGS.pageSize;
    const maxPages = SETTINGS.maxPages;
    const buildUrl_ = (cfg, page) => {
      const start = page * pageSize;
      const filterStr = cfg.queryString ? ("&" + cfg.queryString) : "";
      return credentials.baseUrl + "/" + cfg.endpoint + "?start=" + start + "&limit=" + pageSize + filterStr;
    };

    const results = endpointConfigs.map(() => []);
    const done = endpointConfigs.map(() => false);
    let page = 0;

    while (page < maxPages && done.some(isDone => !isDone)) {
      const pendingIdx = [];
      const requests = [];
      endpointConfigs.forEach((cfg, i) => {
        if (!done[i]) {
          pendingIdx.push(i);
          requests.push({
            url: buildUrl_(cfg, page),
            headers: { APIKEY: credentials.apiKey, Accept: "application/json" }
          });
        }
      });

      const payloads = fetchStelBatchWithTranslation_(requests, credentials, startedAt);
      payloads.forEach((payload, k) => {
        const i = pendingIdx[k];
        const cfg = endpointConfigs[i];
        if (!Array.isArray(payload)) {
          throw new SystemError("Stel Order devolvió una respuesta no tabular al consultar: " + cfg.endpoint, ErrorCodes.VALIDATION);
        }
        results[i].push(...(cfg.transformPage ? cfg.transformPage(payload) : payload));
        if (payload.length < pageSize) {
          done[i] = true;
        }
      });
      page += 1;
    }

    if (page >= maxPages && done.some(isDone => !isDone)) {
      const pendingEndpoints = endpointConfigs.filter((_, i) => !done[i]).map(cfg => cfg.endpoint).join(", ");
      throw new SystemError("Se superó el límite de seguridad de páginas al consultar: " + pendingEndpoints, ErrorCodes.VALIDATION);
    }
    return results;
  }

  function fetchStelApiWithTranslation_(url, credentials, startedAt) {
    try {
      return Http.fetchJson(url, {
        headers: { APIKEY: credentials.apiKey, Accept: "application/json" },
        startedAt: startedAt
      });
    } catch (originalError) {
      throw translateStelHttpError_(originalError);
    }
  }

  function fetchStelBatchWithTranslation_(requests, credentials, startedAt) {
    try {
      return Http.fetchJsonBatch(requests, { startedAt: startedAt });
    } catch (originalError) {
      throw translateStelHttpError_(originalError);
    }
  }

  function translateStelHttpError_(originalError) {
    const code = originalError.code;
    if (code === ErrorCodes.AUTH) {
      return new SystemError("Acceso denegado: Comprueba que tu API KEY de Stel Order sea correcta y tenga permisos.", ErrorCodes.AUTH, originalError.context);
    }
    if (code === ErrorCodes.RATE_LIMIT) {
      return new SystemError("Límite de la API alcanzado: Stel Order ha pausado las descargas por seguridad. Espera un par de minutos.", ErrorCodes.RATE_LIMIT, originalError.context);
    }
    if (code === ErrorCodes.SERVER) {
      return new SystemError("Los servidores de Stel Order están experimentando problemas o no responden.", ErrorCodes.SERVER, originalError.context);
    }
    return new SystemError("Error al conectar con Stel Order: " + originalError.message, code || ErrorCodes.NETWORK);
  }

  const MANIFEST = Object.freeze({
    id: PROVIDER_ID,
    label: "Stel Order",
    defaultBaseUrl: "https://app.stelorder.com/app",
    apiKeyProperty: "STEL_ORDER_API_KEY",
    baseUrlProperty: "STEL_ORDER_BASE_URL",
    licenseProperty: "STEL_ORDER_LICENSE_KEY",
    unlockedFlagProperty: "STEL_ORDER_UNLOCKED",
    commercial: Object.freeze({
      checkoutUrl: "https://www.serveix.me/comprar-modulo-stel-order",
      price: "10 €",
      licenseType: "Pago único de por vida con derecho a actualizaciones",
      isPartner: true,
      partnerBadge: "Partner Oficial de STEL Order",
      systemApproval: "Sistema Aprobado y Certificado por STEL Order",
      description: "Soluciones de control financiero, automatización e integración con STEL Order para Google Sheets."
    }),
    installation: Object.freeze({
      label: "Stel Order",
      description: "Conecta tu cuenta y descarga tus datos reales al instante.",
      seedSampleData: false,
      syncImmediately: false
    })
  });

  return Object.freeze({
    id: MANIFEST.id,
    label: MANIFEST.label,
    defaultBaseUrl: MANIFEST.defaultBaseUrl,
    apiKeyProperty: MANIFEST.apiKeyProperty,
    baseUrlProperty: MANIFEST.baseUrlProperty,
    licenseProperty: MANIFEST.licenseProperty,
    unlockedFlagProperty: MANIFEST.unlockedFlagProperty,
    commercial: MANIFEST.commercial,
    installation: MANIFEST.installation,
    getCommercialInfo: () => MANIFEST.commercial,
    getManifest: () => MANIFEST,
    testConnection: testConnection,
    fetchData: fetchData
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.StelOrderProvider = StelOrderProvider;
}
if (typeof this !== "undefined") {
  this.StelOrderProvider = StelOrderProvider;
}`;
  }

  /**
   * Controlador de peticiones HTTP para cuando este archivo se publique como Web App.
   * Permite que hojas clientes remotas validen la clave, descarguen el módulo o procesen webhooks.
   */
  function handleHttpRequest(e) {
    try {
      let params = (e && e.parameter) || {};

      // Si la petición viene con cuerpo JSON (POST)
      if (e && e.postData && e.postData.contents) {
        try {
          const body = JSON.parse(e.postData.contents);
          params = Object.assign({}, params, body);
        } catch (_) {}
      }

      const action = params.action || "activate";
      const key = params.key || params.licenseKey;
      const sheetId = params.sheetId || params.spreadsheetId;
      const email = params.email;

      // 1. ACTIVACIÓN Y VALIDACIÓN REMOTA
      if (action === "activate" || action === "validate") {
        const result = validateAndActivate(key, sheetId, email);
        return ContentService.createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }

      // 2. ENTREGA DINÁMICA DEL MÓDULO (PLUGIN DELIVERY)
      if (action === "fetchModule" || action === "getModule") {
        const validation = validateAndActivate(key, sheetId, email);
        if (!validation.success) {
          return ContentService.createTextOutput(JSON.stringify(validation))
            .setMimeType(ContentService.MimeType.JSON);
        }
        return ContentService.createTextOutput(JSON.stringify({
          success: true,
          module: "STEL_ORDER",
          version: "2.3.0",
          code: getModuleCode_(),
          message: "Módulo STEL Order autorizado y descargado con éxito."
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // 3. WEBHOOK AUTOMÁTICO DE COMPRA (Stripe / LemonSqueezy / Formulario)
      if (action === "webhook_checkout" || action === "webhook") {
        const customerEmail = params.customer_email || params.email || (params.data && params.data.object && params.data.object.customer_email);
        const customerName = params.customer_name || params.name || (params.data && params.data.object && params.data.object.customer_name) || "";
        if (!customerEmail) {
          return ContentService.createTextOutput(JSON.stringify({ success: false, message: "Email del comprador no encontrado en el webhook." }))
            .setMimeType(ContentService.MimeType.JSON);
        }
        const license = issueLicense(customerEmail, customerName, "Venta Webhook Automática");
        return ContentService.createTextOutput(JSON.stringify({
          success: true,
          message: "Licencia emitida y enviada por correo automáticamente.",
          key: license.key,
          email: license.email,
          emailSent: license.emailSent
        })).setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(JSON.stringify({ success: false, message: "Acción no reconocida." }))
        .setMimeType(ContentService.MimeType.JSON);
    } catch (err) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  /**
   * UI de Administrador para emitir una licencia fácilmente desde Google Sheets.
   */
  function uiAdminIssueLicense() {
    const ui = SpreadsheetApp.getUi();
    const emailResp = ui.prompt("🔑 Emitir Licencia STEL Order", "Introduce el email del cliente comprador:", ui.ButtonSet.OK_CANCEL);
    if (emailResp.getSelectedButton() !== ui.Button.OK) return;

    const email = emailResp.getResponseText().trim();
    if (!email) {
      ui.alert("El email es obligatorio.");
      return;
    }

    const companyResp = ui.prompt("🔑 Emitir Licencia STEL Order", "Nombre de la empresa o cliente (opcional):", ui.ButtonSet.OK_CANCEL);
    const company = companyResp.getSelectedButton() === ui.Button.OK ? companyResp.getResponseText().trim() : "";

    const license = issueLicense(email, company, "Emitida desde menú Serveix Control");

    const mensaje =
      "🎉 ¡LICENCIA GENERADA CON ÉXITO!\n" +
      "--------------------------------------------------\n" +
      "• Clave: " + license.key + "\n" +
      "• Cliente: " + license.email + "\n" +
      "• Email enviado: " + (license.emailSent ? "✅ SÍ (Automático a su bandeja)" : "⚠️ No enviado") + "\n" +
      "• Fecha: " + license.emissionDate + "\n\n" +
      (license.emailSent ? "El cliente ya ha recibido el email con las instrucciones de activación." : "Copia esta clave y envíasela al cliente para que la active.");

    ui.alert("Licencia Emitida", mensaje, ui.ButtonSet.OK);
  }

  function uiAdminOpenLicensesSheet() {
    const sheet = getOrCreateSheet_();
    SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(sheet);
  }

  return Object.freeze({
    issueLicense,
    validateAndActivate,
    handleHttpRequest,
    uiAdminIssueLicense,
    uiAdminOpenLicensesSheet,
    isServerModule: true
  });

})();

// ============================================================================
// PUENTES GLOBALES PARA APPS SCRIPT WEB APP
// ============================================================================

/** Endpoint GET para validación de licencias remotas vía Web App. */
function doGet(e) {
  if (typeof LicenseServer !== "undefined") {
    return LicenseServer.handleHttpRequest(e);
  }
  return ContentService.createTextOutput(JSON.stringify({ success: false, message: "LicenseServer no disponible." }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Endpoint POST para validación de licencias remotas vía Web App. */
function doPost(e) {
  if (typeof LicenseServer !== "undefined") {
    return LicenseServer.handleHttpRequest(e);
  }
  return ContentService.createTextOutput(JSON.stringify({ success: false, message: "LicenseServer no disponible." }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Delegados de menú del Administrador */
function uiAdminIssueLicense() {
  return LicenseServer.uiAdminIssueLicense();
}
function uiAdminOpenLicensesSheet() {
  return LicenseServer.uiAdminOpenLicensesSheet();
}

