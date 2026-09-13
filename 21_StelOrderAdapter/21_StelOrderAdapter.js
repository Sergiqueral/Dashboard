/**
 * 21_StelOrderAdapter.js
 * Nivel: Adaptadores (Infraestructura / Conectores Plug & Play)
 * Responsabilidad: Adaptador Estandarizado para STEL Order.
 * Sigue el patrón modular (Namespace/IIFE) para servir de plantilla a futuros proveedores.
 * Ninguna lógica de red, paginación, metadatos comerciales o cruce de datos sale de este archivo.
 */

var StelOrderProvider = (function () {
  const SETTINGS = Object.freeze({
    // Paginación: 500 es el máximo real admitido por la API de Stel Order
    // (confirmado en su OpenAPI: "limited to 100 items per request by default
    // but can be increased to 500 using limit clause"). Usar el máximo reduce
    // drásticamente el número de llamadas necesarias frente al histórico anterior (200).
    pageSize: 500,
    maxPages: 100, // Safeguard contra bucles infinitos (máx 50.000 registros por endpoint)

    // Metadatos para un futuro Rate Limiter global en el sistema
    rateLimits: Object.freeze({
      maxRequestsPerMinute: 60,
      maxRequestsPerDay: 300 // Asumimos el plan Lite por seguridad (MVP)
    }),

    endpoints: Object.freeze({
      // Fiscalidad (Invoices)
      salesInvoices: "ordinaryInvoices",
      purchasesInvoices: "purchaseInvoices",
      refundsInvoices: "refundInvoices",
      // Tesorería (Receipts)
      salesReceipts: "ordinaryInvoiceReceipts",
      purchasesReceipts: "purchaseInvoiceReceipts",
      refundsReceipts: "refundInvoiceReceipts",
      // Atípicos
      expenses: "expenses"
    })
  });

  const PROVIDER_ID = "STEL_ORDER";

  function testConnection(credentials) {
    const endpoint = `${credentials.baseUrl}/clients?start=0&limit=1`;
    const payload = fetchStelApiWithTranslation_(endpoint, credentials, Date.now());

    if (!Array.isArray(payload)) {
      throw new SystemError("Stel Order devolvió una estructura irreconocible durante la prueba de conexión.", ErrorCodes.VALIDATION);
    }
    return true;
  }

  /**
   * Coordina la estrategia de filtros de fecha y empaqueta el resultado en el modelo canónico.
   */
  function fetchData(credentials, options) {
    const startedAt = Date.now();

    // 1. ESTRATEGIA ANTI-BLOQUEO (Filtro Histórico Seguro)
    const historyMonths = (options && typeof options.syncHistoryMonths === "number") ? options.syncHistoryMonths : 24;

    const dateLimit = new Date();
    dateLimit.setMonth(dateLimit.getMonth() - historyMonths);
    dateLimit.setDate(1); // Forzamos al día 1 del mes límite para traer meses completos
    dateLimit.setHours(0, 0, 0, 0);

    // Formato ISO 8601 exacto requerido por Stel Order: "yyyy-MM-dd'T'HH:mm:ssZ"
    const isoDateFilter = typeof Utilities !== "undefined"
      ? Utilities.formatDate(dateLimit, "UTC", "yyyy-MM-dd'T'HH:mm:ss+0000")
      : dateLimit.toISOString().replace(/\.\d{3}Z$/, "+0000");

    const documentQuery = `start-date=${encodeURIComponent(isoDateFilter)}`;
    const receiptQuery = `start-payment-term-date=${encodeURIComponent(isoDateFilter)}`;

    const endpoints = SETTINGS.endpoints;

    // 2. FASE FISCAL + ATÍPICOS EN PARALELO
    // Facturas (ventas/compras/abonos) y Gastos son independientes entre sí:
    // se piden concurrentemente vía UrlFetchApp.fetchAll() en vez de en serie,
    // reduciendo la latencia total sin aumentar el número de llamadas a la API.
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
      return []; // El lote ya está indexado: no hace falta acumular los registros crudos.
    };

    const fiscalResults = fetchStelMultiPaginated_([
      { endpoint: endpoints.salesInvoices, queryString: documentQuery, transformPage: indexInvoicePage_ },
      { endpoint: endpoints.purchasesInvoices, queryString: documentQuery, transformPage: indexInvoicePage_ },
      { endpoint: endpoints.refundsInvoices, queryString: documentQuery, transformPage: indexInvoicePage_ },
      { endpoint: endpoints.expenses, queryString: documentQuery, transformPage: page => page.map(expense => translateBasicRecord_(expense, "expenses")) }
    ], credentials, startedAt);
    const expenses = fiscalResults[3];

    // 3. FASE DE TESORERÍA (RECIBOS) EN PARALELO
    // Depende de que fiscalMap ya esté completo (cruce de impuestos), pero los 3 tipos
    // de recibo (ventas/compras/abonos) son independientes entre sí.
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
    const parentRef = source["full-reference"] || source.reference || (parentId ? `ID-${parentId}` : `ID-${source.id}`);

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
      reference: source.reference || source["full-reference"] || `ID-${source.id}`,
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

  /**
   * Descarga en PARALELO las páginas de varios endpoints INDEPENDIENTES entre sí,
   * usando UrlFetchApp.fetchAll() (vía Http.fetchJsonBatch) en vez de peticiones en serie.
   * En cada "ronda" se piden a la vez las páginas pendientes de todos los endpoints que
   * aún no han agotado su paginación; los endpoints que ya terminaron se excluyen de
   * las siguientes rondas. Esto reduce la latencia total sin aumentar el nº de llamadas.
   * @param {Array<{endpoint:string, queryString?:string, transformPage?:Function}>} endpointConfigs
   * @return {Array<Array>} Un array de resultados, en el mismo orden que `endpointConfigs`.
   */
  function fetchStelMultiPaginated_(endpointConfigs, credentials, startedAt) {
    const pageSize = SETTINGS.pageSize;
    const maxPages = SETTINGS.maxPages;

    const buildUrl_ = (cfg, page) => {
      const start = page * pageSize;
      const filterStr = cfg.queryString ? `&${cfg.queryString}` : '';
      return `${credentials.baseUrl}/${cfg.endpoint}?start=${start}&limit=${pageSize}${filterStr}`;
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
          throw new SystemError(`Stel Order devolvió una respuesta no tabular al consultar: ${cfg.endpoint}.`, ErrorCodes.VALIDATION);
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
      throw new SystemError(`Se superó el límite de seguridad de ${maxPages} páginas al consultar: ${pendingEndpoints}. Sincroniza un rango de fechas menor.`, ErrorCodes.VALIDATION);
    }

    return results;
  }

  /**
   * Descarga por páginas y procesa cada lote al vuelo (chunks) mediante `transformPage`,
   * evitando retener el payload crudo completo del endpoint en memoria a la vez.
   * @param {Function=} transformPage Recibe el lote crudo de una página y devuelve el array a acumular.
   */
  function fetchStelPaginated_(endpoint, credentials, startedAt, queryString = "", transformPage) {
    const records = [];
    const pageSize = SETTINGS.pageSize;
    const maxPages = SETTINGS.maxPages;

    for (let page = 0; page < maxPages; page += 1) {
      const start = page * pageSize;
      const filterStr = queryString ? `&${queryString}` : '';
      const url = `${credentials.baseUrl}/${endpoint}?start=${start}&limit=${pageSize}${filterStr}`;

      const payload = fetchStelApiWithTranslation_(url, credentials, startedAt);

      if (!Array.isArray(payload)) {
        throw new SystemError(`Stel Order devolvió una respuesta no tabular al consultar: ${endpoint}.`, ErrorCodes.VALIDATION);
      }

      records.push(...(transformPage ? transformPage(payload) : payload));

      if (payload.length < pageSize) {
        return records;
      }
    }

    throw new SystemError(`Se superó el límite de seguridad de ${maxPages} páginas al consultar ${endpoint}. Sincroniza un rango de fechas menor.`, ErrorCodes.VALIDATION);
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

  /**
   * Igual que fetchStelApiWithTranslation_ pero para varias peticiones independientes
   * resueltas en paralelo (Http.fetchJsonBatch -> UrlFetchApp.fetchAll).
   * @param {Array<{url:string, headers?:Object}>} requests
   * @return {Array<Object>} Los payloads JSON, en el mismo orden que `requests`.
   */
  function fetchStelBatchWithTranslation_(requests, credentials, startedAt) {
    try {
      return Http.fetchJsonBatch(requests, { startedAt: startedAt });
    } catch (originalError) {
      throw translateStelHttpError_(originalError);
    }
  }

  /**
   * Traduce un error HTTP genérico a un SystemError con mensaje orientado al usuario final,
   * clasificado por código estandarizado (evita comparar texto del mensaje).
   */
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

    return new SystemError(`Error al conectar con STEL Order: ${originalError.message}`, code || ErrorCodes.NETWORK);
  }

  // --------------------------------------------------------------------------
  // MANIFIESTO, IDENTIDAD Y METADATOS EXCLUSIVOS DE STEL ORDER
  // --------------------------------------------------------------------------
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

  // Exponemos ÚNICAMENTE el contrato público (El Adaptador)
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
    getCommercialInfo: () => MANIFEST.commercial,
    getManifest: () => MANIFEST,
    testConnection: testConnection,
    fetchData: fetchData
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.StelOrderProvider = StelOrderProvider;
}

// Auto-registro en el Gateway desacoplado del Dashboard
if (typeof ProviderGateway !== "undefined" && typeof ProviderGateway.registerProvider === "function") {
  ProviderGateway.registerProvider(StelOrderProvider);
}