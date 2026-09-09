/**
 * 20_StelOrderAdapter.js
 * Nivel: Adaptadores (Infraestructura / Aplicación)
 * Responsabilidad: Adaptador Estandarizado para Stel Order.
 * Sigue el patrón modular (Namespace/IIFE) para servir de plantilla a futuros proveedores.
 * Ninguna lógica de red, paginación o cruce de datos sale de este archivo.
 */

const StelOrderProvider = (function() {
  const SETTINGS = Object.freeze({
    // Paginación: 200 balancea el uso de llamadas API (menos peticiones)
    // con el límite de memoria RAM de Google Apps Script.
    pageSize: 200,
    maxPages: 100, // Safeguard contra bucles infinitos (máx 20.000 registros por endpoint)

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

    const fiscalMap = buildFiscalMap_(credentials, startedAt, documentQuery);
    const endpoints = SETTINGS.endpoints;

    const sales = fetchAndCrossReceipts_(endpoints.salesReceipts, "sales", fiscalMap, credentials, startedAt, receiptQuery);
    const purchases = fetchAndCrossReceipts_(endpoints.purchasesReceipts, "purchases", fiscalMap, credentials, startedAt, receiptQuery);
    const refunds = fetchAndCrossReceipts_(endpoints.refundsReceipts, "refunds", fiscalMap, credentials, startedAt, receiptQuery);

    const expenses = fetchStelPaginated_(endpoints.expenses, credentials, startedAt, documentQuery,
      page => page.map(expense => translateBasicRecord_(expense, "expenses")));

    return {
      sales: sales,
      purchases: purchases,
      refunds: refunds,
      expenses: expenses
    };
  }

  /**
   * Descarga las cabeceras de todas las facturas y construye un diccionario O(1).
   * Indexa cada lote (página) al vuelo: nunca retiene en memoria el conjunto completo de facturas en crudo.
   */
  function buildFiscalMap_(credentials, startedAt, queryString) {
    const endpoints = SETTINGS.endpoints;
    const normalizeNum = Converters.normalizeNumber;

    const map = {};
    const indexInvoicePage_ = (page) => {
      page.forEach(inv => {
        if (inv.id) {
          map[inv.id] = {
            total: normalizeNum(inv.total || inv.amount || inv["total-amount"], 0),
            tax: normalizeNum(inv.tax || inv["tax-amount"] || inv["tax-total-amount"], 0),
            date: inv.date || inv["invoice-date"]
          };
        }
      });
      return []; // El lote ya está indexado: no hace falta acumular los registros crudos.
    };

    fetchStelPaginated_(endpoints.salesInvoices, credentials, startedAt, queryString, indexInvoicePage_);
    fetchStelPaginated_(endpoints.purchasesInvoices, credentials, startedAt, queryString, indexInvoicePage_);
    fetchStelPaginated_(endpoints.refundsInvoices, credentials, startedAt, queryString, indexInvoicePage_);

    return map;
  }

  function fetchAndCrossReceipts_(endpoint, kind, fiscalMap, credentials, startedAt, queryString) {
    // Traducimos cada página según llega en vez de acumular todo el crudo y mapear al final.
    return fetchStelPaginated_(endpoint, credentials, startedAt, queryString,
      page => page.map(receipt => translateReceiptWithTax_(receipt, kind, fiscalMap)));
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
      // Clasificamos por código estandarizado (SystemError) en vez de comparar texto del mensaje.
      const code = originalError.code;

      if (code === ErrorCodes.AUTH) {
        throw new SystemError("Acceso denegado: Comprueba que tu API KEY de Stel Order sea correcta y tenga permisos.", ErrorCodes.AUTH, originalError.context);
      }
      if (code === ErrorCodes.RATE_LIMIT) {
        throw new SystemError("Límite de la API alcanzado: Stel Order ha pausado las descargas por seguridad. Por favor, espera un par de minutos antes de volver a sincronizar.", ErrorCodes.RATE_LIMIT, originalError.context);
      }
      if (code === ErrorCodes.SERVER) {
        throw new SystemError("Los servidores de Stel Order están experimentando problemas o no responden. Inténtalo más tarde.", ErrorCodes.SERVER, originalError.context);
      }

      throw new SystemError(`Error al conectar con Stel Order: ${originalError.message}`, code || ErrorCodes.NETWORK);
    }
  }

  // Exponemos ÚNICAMENTE el contrato público (El Adaptador)
  return Object.freeze({
    id: PROVIDER_ID,
    label: "Stel Order",
    defaultBaseUrl: "https://app.stelorder.com/app",
    apiKeyProperty: "STEL_ORDER_API_KEY",
    baseUrlProperty: "STEL_ORDER_BASE_URL",
    testConnection: testConnection,
    fetchData: fetchData
  });
})();