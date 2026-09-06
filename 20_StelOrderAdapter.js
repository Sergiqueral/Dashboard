/**
 * 20_StelOrderAdapter.js
 * Adaptador de lectura de Stel Order para el contrato minimo del .
 * Solo traduce payloads: no escribe hojas ni conoce la UI.
 */

/** Registro del proveedor: identidad, endpoints y claves que necesita su gateway. */
const STEL_ORDER_SETTINGS = Object.freeze({
  pageSize: 100,
  maxPages: 100,
  endpoints: Object.freeze({
    sales: "ordinaryInvoiceReceipts",
    purchases: "purchaseInvoiceReceipts",
    refunds: "refundInvoiceReceipts",
    expenses: "expenses"
  })
});

const STEL_ORDER_PROVIDER = Object.freeze({
  id: "STEL_ORDER",
  label: "Stel Order",
  defaultBaseUrl: "https://app.stelorder.com/app",
  apiKeyProperty: "STEL_ORDER_API_KEY",
  baseUrlProperty: "STEL_ORDER_BASE_URL",
  testConnection: testStelOrderConnection,
  fetchData: fetchStelMvpData
});

function testStelOrderConnection(credentials) {
  const endpoint = `${credentials.baseUrl}/clients?start=0&limit=1`;

  try {
    const payload = fetchStelJson_(endpoint, credentials, Date.now());
    if (!Array.isArray(payload)) throw new Error("Stel Order devolvió una respuesta no válida durante el test de conexión.");
    return true;
  } catch (error) {
    if (error.message.includes("401") || error.message.includes("403")) {
      throw new Error("Credenciales inválidas. Comprueba tu API KEY de Stel Order.");
    }
    throw error;
  }
}

/**
 * Descarga y traduce las cuatro colecciones financieras del .
 * @param {{apiKey: string, baseUrl: string}} credentials Credenciales normalizadas.
 * @return {Object} Colecciones canonicas agrupadas por tipo.
 */
function fetchStelMvpData(credentials) {
  const startedAt = Date.now();
  const result = { sales: [], purchases: [], refunds: [], expenses: [] };
  Object.keys(STEL_ORDER_SETTINGS.endpoints).forEach(kind => {
    result[kind] = fetchStelCollection(STEL_ORDER_SETTINGS.endpoints[kind], credentials, startedAt)
      .map(record => translateStelOrderRecord(record, kind));
  });
  return result;
}

/**
 * Lee una coleccion paginada de Stel Order.
 * @param {string} endpoint Nombre del endpoint relativo a /app.
 * @param {{apiKey: string, baseUrl: string}} credentials Credenciales de API.
 * @return {Array<Object>} Payloads crudos de la coleccion.
 * @throws {Error} Ante HTTP no exitoso, JSON invalido o paginacion insegura.
 */
function fetchStelCollection(endpoint, credentials, startedAt) {
  const records = [];
  const seenPages = {};
  const pageSize = STEL_ORDER_SETTINGS.pageSize || CONFIG.defaultPageSize;
  const maxPages = STEL_ORDER_SETTINGS.maxPages || CONFIG.defaultMaxPages;
  for (let page = 0; page < maxPages; page += 1) {
    const start = page * pageSize;
    const pageKey = `${endpoint}:${start}`;
    if (seenPages[pageKey]) throw new Error(`Paginación repetida en ${endpoint}.`);
    seenPages[pageKey] = true;
    const url = `${credentials.baseUrl}/${endpoint}?start=${start}&limit=${pageSize}`;
    const payload = fetchStelJson_(url, credentials, startedAt);
    if (!Array.isArray(payload)) throw new Error(`Respuesta no tabular en ${endpoint}.`);
    records.push(...payload);
    if (payload.length < pageSize) return records;
  }
  throw new Error(`Se superó el límite de páginas en ${endpoint}.`);
}

function fetchStelJson_(url, credentials, startedAt) {
  const attempts = CONFIG.httpAttempts;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    enforceExecutionBudget(startedAt, CONFIG.executionBudgetMs);
    const response = UrlFetchApp.fetch(url, {
      method: "get",
      headers: { APIKEY: credentials.apiKey, Accept: "application/json" },
      muteHttpExceptions: true
    });
    const status = response.getResponseCode();
    if (status >= 200 && status < 300) {
      try {
        return JSON.parse(response.getContentText());
      } catch (error) {
        throw new Error("La respuesta de Stel Order no contiene JSON válido.");
      }
    }
    if (attempt < attempts && (status === 408 || status === 429 || status >= 500)) {
      const delayMs = Math.min(getStelRetryAfterMs_(response) || CONFIG.retryBaseMs * Math.pow(2, attempt - 1), CONFIG.retryMaxMs);
      enforceExecutionBudget(startedAt, CONFIG.executionBudgetMs, delayMs);
      Utilities.sleep(delayMs);
      continue;
    }
    throw new Error(`Stel Order respondió con estado ${status}.`);
  }
  throw new Error("Stel Order agotó sus reintentos.");
}

function getStelRetryAfterMs_(response) {
  const headers = response && typeof response.getHeaders === "function" ? response.getHeaders() || {} : {};
  const value = headers["Retry-After"] || headers["retry-after"];
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : 0;
}

/** Traduce el contrato externo de Stel Order al registro canónico del sistema. */
function translateStelOrderRecord(record, kind) {
  const source = record || {};

  // Normalización tolerante de terceros
  const thirdParty = source.customer || source.supplier || source["customer-name"] || source["supplier-name"] || "Desconocido";

  // Extracción de importes a prueba de cambios de API
  const rawTotal = source.total || source.amount || source["total-amount"] || 0;
  const rawTax = source.tax || source["tax-amount"] || source["tax-total-amount"] || 0;

  return buildCanonicalRecord({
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
  }, kind, STEL_ORDER_PROVIDER.id);
}