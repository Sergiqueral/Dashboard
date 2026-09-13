/**
 * ============================================================================
 * 30_ModuleRepository.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Repositorio y Entrega Dinámica de Módulos (Plugin Delivery)
 * Responsabilidad: Almacenar, versionar y empaquetar el código fuente de los
 * conectores ERP autorizados para su inyección remota en los Dashboards clientes.
 * ============================================================================
 */

const ModuleRepository = (function () {

  const MODULES = Object.freeze({
    STEL_ORDER: Object.freeze({
      id: "STEL_ORDER",
      name: "STEL Order",
      version: "2.3.0",
      description: "Conector oficial desarrollado por SERVEIX para STEL Order.",
      getCode: getStelOrderModuleCode_
    })
  });

  /**
   * Comprueba si el módulo solicitado existe en el catálogo.
   *
   * @param {string} moduleId
   * @return {boolean}
   */
  function hasModule(moduleId) {
    if (!moduleId || typeof moduleId !== "string") return false;
    return Boolean(MODULES[moduleId.toUpperCase().trim()]);
  }

  /**
   * Obtiene los metadatos de un módulo.
   *
   * @param {string} moduleId
   * @return {Object|null}
   */
  function getModuleMetadata(moduleId) {
    if (!hasModule(moduleId)) return null;
    const mod = MODULES[moduleId.toUpperCase().trim()];
    return {
      id: mod.id,
      name: mod.name,
      version: mod.version,
      description: mod.description
    };
  }

  /**
   * Genera el payload de código fuente empaquetado del conector para el cliente.
   *
   * @param {string} moduleId
   * @return {string|null}
   */
  function getModuleCode(moduleId) {
    if (!hasModule(moduleId)) return null;
    return MODULES[moduleId.toUpperCase().trim()].getCode();
  }

  /**
   * Código fuente empaquetado del adaptador de STEL Order.
   */
  function getStelOrderModuleCode_() {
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
      throw new SystemError("STEL Order devolvió una estructura irreconocible durante la prueba de conexión.", ErrorCodes.VALIDATION);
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
    const indexInvoicePage_ = function (page) {
      page.forEach(function (inv) {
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
      { endpoint: endpoints.expenses, queryString: documentQuery, transformPage: function (page) { return page.map(function (exp) { return translateBasicRecord_(exp, "expenses"); }); } }
    ], credentials, startedAt);
    const expenses = fiscalResults[3];

    const receiptResults = fetchStelMultiPaginated_([
      { endpoint: endpoints.salesReceipts, queryString: receiptQuery, transformPage: function (page) { return page.map(function (rcpt) { return translateReceiptWithTax_(rcpt, "sales", fiscalMap); }); } },
      { endpoint: endpoints.purchasesReceipts, queryString: receiptQuery, transformPage: function (page) { return page.map(function (rcpt) { return translateReceiptWithTax_(rcpt, "purchases", fiscalMap); }); } },
      { endpoint: endpoints.refundsReceipts, queryString: receiptQuery, transformPage: function (page) { return page.map(function (rcpt) { return translateReceiptWithTax_(rcpt, "refunds", fiscalMap); }); } }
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
      thirdParty: thirdParty,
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
      rawTotal: rawTotal,
      rawTax: rawTax,
      paymentDate: source["payment-date"] || source.date,
      dueDate: source["payment-term-date"] || source.date,
      isPaid: Boolean(source.paid || source["is-paid"]),
      thirdParty: thirdParty,
      category: kind.toUpperCase(),
      status: "PROCESADO"
    }, kind, PROVIDER_ID);
  }

  function fetchStelMultiPaginated_(endpointConfigs, credentials, startedAt) {
    const pageSize = SETTINGS.pageSize;
    const maxPages = SETTINGS.maxPages;

    const buildUrl_ = function (cfg, page) {
      const start = page * pageSize;
      const filterStr = cfg.queryString ? ("&" + cfg.queryString) : "";
      return credentials.baseUrl + "/" + cfg.endpoint + "?start=" + start + "&limit=" + pageSize + filterStr;
    };

    const results = endpointConfigs.map(function () { return []; });
    const done = endpointConfigs.map(function () { return false; });

    let page = 0;
    while (page < maxPages && done.some(function (isDone) { return !isDone; })) {
      const pendingIdx = [];
      const requests = [];

      endpointConfigs.forEach(function (cfg, i) {
        if (!done[i]) {
          pendingIdx.push(i);
          requests.push({
            url: buildUrl_(cfg, page),
            headers: { APIKEY: credentials.apiKey, Accept: "application/json" }
          });
        }
      });

      const payloads = fetchStelBatchWithTranslation_(requests, credentials, startedAt);
      payloads.forEach(function (payload, k) {
        const i = pendingIdx[k];
        const cfg = endpointConfigs[i];
        if (!Array.isArray(payload)) {
          throw new SystemError("STEL Order devolvió una respuesta no tabular al consultar: " + cfg.endpoint, ErrorCodes.VALIDATION);
        }
        results[i].push(...(cfg.transformPage ? cfg.transformPage(payload) : payload));
        if (payload.length < pageSize) {
          done[i] = true;
        }
      });
      page += 1;
    }

    if (page >= maxPages && done.some(function (isDone) { return !isDone; })) {
      const pendingEndpoints = endpointConfigs.filter(function (_, i) { return !done[i]; }).map(function (cfg) { return cfg.endpoint; }).join(", ");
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
      return new SystemError("Acceso denegado: Comprueba que tu API KEY de STEL Order sea correcta y tenga permisos.", ErrorCodes.AUTH, originalError.context);
    }
    if (code === ErrorCodes.RATE_LIMIT) {
      return new SystemError("Límite de la API alcanzado: STEL Order ha pausado las descargas por seguridad. Por favor, espera un par de minutos antes de volver a sincronizar.", ErrorCodes.RATE_LIMIT, originalError.context);
    }
    if (code === ErrorCodes.SERVER) {
      return new SystemError("Los servidores de STEL Order están experimentando problemas o no responden. Inténtalo más tarde.", ErrorCodes.SERVER, originalError.context);
    }
    return new SystemError("Error al conectar con STEL Order: " + originalError.message, code || ErrorCodes.NETWORK);
  }

  const MANIFEST = Object.freeze({
    id: PROVIDER_ID,
    label: "STEL Order",
    symbol: "🦍",
    brandColor: "#FD6C00",
    secondaryColor: "#282848",
    claim: "Haz tu negocio y tu vida más fácil",
    rating: "4,9/5 (+3.000 reseñas)",
    defaultBaseUrl: "https://app.stelorder.com/app",
    apiKeyProperty: "STEL_ORDER_API_KEY",
    baseUrlProperty: "STEL_ORDER_BASE_URL",
    licenseProperty: "STEL_ORDER_LICENSE_KEY",
    unlockedFlagProperty: "STEL_ORDER_UNLOCKED",

<<<<<<<< HEAD:30_ModuleRepository.js
========
    // Bloque oficial del Partner / ERP (Colores, enlaces, badges)
    partner: Object.freeze({
      name: "STEL Order",
      symbol: "🦍",
      brandColor: "#FD6C00",          // Color corporativo principal (Naranja 100%)
      secondaryColor: "#282848",      // Color secundario oficial (Azul oscuro)
      website: "https://www.stelorder.com/",
      partnerResourcesUrl: "https://www.stelorder.com/recursos-partner/",
      claim: "Haz tu negocio y tu vida más fáciles",
      rating: "4,9/5 (+3.000 reseñas reales)",
      badge: "Solution Partner de STEL Order"
    }),

    // Metadatos comerciales y de licenciamiento aislados en su propio conector
>>>>>>>> STELORDER-Dashboard_Sheets:21_StelOrderAdapter/21_StelOrderAdapter.js
    commercial: Object.freeze({
      checkoutUrl: "https://www.serveix.me",
      price: "10 €",
      licenseType: "Licencia comercial de SERVEIX (Pago único con actualizaciones)",
      isPartner: true,
      partnerBadge: "Solution Partner de STEL Order",
      systemApproval: "Desarrollo independiente de SERVEIX (Solution Partner)",
      description: "Soluciones de control financiero, automatización y sincronización de tesorería desarrolladas por SERVEIX para STEL Order.",
      supportContact: "soporte@serveix.me",
      legalNotice: "Aviso legal y de responsabilidad: Esta plantilla de Google Sheets y su conector han sido desarrollados íntegramente por SERVEIX de forma independiente. SERVEIX es Solution Partner de STEL Order. Este producto no es un software oficial de STEL Order, ni está avalado, recomendado ni soportado técnicamente por STEL Order. STEL Order no es responsable del funcionamiento, integridad de datos, soporte o mantenimiento de esta plantilla. El soporte técnico es gestionado exclusivamente por SERVEIX."
    }),

    // Capacidades técnicas: qué datos importa y sincroniza
    capabilities: Object.freeze({
      dataTypes: ["ventas", "compras", "cobros", "pagos", "vencimientos", "gastos"],
      historicalMonths: 24,
      supportsPagination: true,
      requiresApiKey: true
    }),

    installation: Object.freeze({
      label: "STEL Order",
      description: "Conecta tu cuenta y descarga tus datos reales al instante. «Haz tu negocio y tu vida más fácil».",
      seedSampleData: false,
      syncImmediately: false
    })
  });

  return Object.freeze({
    id: MANIFEST.id,
    label: MANIFEST.label,
    symbol: MANIFEST.partner.symbol,
    brandColor: MANIFEST.partner.brandColor,
    secondaryColor: MANIFEST.partner.secondaryColor,
    partner: MANIFEST.partner,
    defaultBaseUrl: MANIFEST.defaultBaseUrl,
    apiKeyProperty: MANIFEST.apiKeyProperty,
    baseUrlProperty: MANIFEST.baseUrlProperty,
    licenseProperty: MANIFEST.licenseProperty,
    unlockedFlagProperty: MANIFEST.unlockedFlagProperty,
    commercial: MANIFEST.commercial,
    capabilities: MANIFEST.capabilities,
    installation: MANIFEST.installation,
    getCommercialInfo: function () { return MANIFEST.commercial; },
    getManifest: function () { return MANIFEST; },
    testConnection: testConnection,
    fetchData: fetchData
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.StelOrderProvider = StelOrderProvider;
}
<<<<<<<< HEAD:30_ModuleRepository.js
if (typeof ProviderGateway !== "undefined" && typeof ProviderGateway.registerProvider === "function") {
  ProviderGateway.registerProvider(StelOrderProvider);
}`;
  }

  return Object.freeze({
    hasModule,
    getModuleMetadata,
    getModuleCode
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.ModuleRepository = ModuleRepository;
}

========

// Auto-registro en el Gateway desacoplado del Dashboard
if (typeof ProviderGateway !== "undefined" && typeof ProviderGateway.registerProvider === "function") {
  ProviderGateway.registerProvider(StelOrderProvider);
}
>>>>>>>> STELORDER-Dashboard_Sheets:21_StelOrderAdapter/21_StelOrderAdapter.js
