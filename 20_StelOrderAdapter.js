/**
 * 20_StelOrderAdapter.js
 * Adaptador de lectura de Stel Order para el contrato minimo del .
 * Solo traduce payloads: no escribe hojas ni conoce la UI.
 */

/** Registro del proveedor: identidad, endpoints y claves que necesita su gateway. */
const STEL_ORDER_PROVIDER = Object.freeze({
  id: "STEL_ORDER",
  label: "Stel Order",
  defaultBaseUrl: "https://app.stelorder.com/app",
  apiKeyProperty: "STEL_ORDER_API_KEY",
  baseUrlProperty: "STEL_ORDER_BASE_URL",
  pageSize: 500,
  maxPages: 100,
  rateLimit: Object.freeze({ callsPerMinute: 60, callsPerDay: 300 }),
  endpoints: Object.freeze({
    sales: "ordinaryInvoiceReceipts",
    purchases: "purchaseInvoiceReceipts",
    refunds: "refundInvoiceReceipts",
    expenses: "expenses"
  }),
  testConnection: testStelOrderConnection,
  fetchData: fetchStelMvpData
});

/** Registro extensible de proveedores disponibles para el . */
const MVP_PROVIDER_ADAPTERS = Object.freeze({ STEL_ORDER: STEL_ORDER_PROVIDER });
const MVP_DEFAULT_PROVIDER_ID = "STEL_ORDER";

function testStelOrderConnection(credentials) {
  const endpoint = `${credentials.baseUrl}/${STEL_ORDER_PROVIDER.endpoints.sales}?start=0&limit=1`;
  const payload = mvpFetchJson(endpoint, {
    headers: { APIKEY: credentials.apiKey, Accept: "application/json" }
  });
  if (!Array.isArray(payload)) throw new Error("Stel Order devolvio una respuesta no tabular.");
  return { ok: true, message: "Conexion validada." };
}

/**
 * Descarga y traduce las cuatro colecciones financieras del .
 * @param {{apiKey: string, baseUrl: string}} credentials Credenciales normalizadas.
 * @return {Object} Colecciones canonicas agrupadas por tipo.
 */
function fetchStelMvpData(credentials) {
  const startedAt = Date.now();
  const result = { sales: [], purchases: [], refunds: [], expenses: [], totalRecords: 0 };
  Object.keys(STEL_ORDER_PROVIDER.endpoints).forEach(kind => {
    result[kind] = fetchStelCollection(STEL_ORDER_PROVIDER.endpoints[kind], credentials, startedAt)
      .map(record => translateStelOrderRecord(record, kind));
    result.totalRecords += result[kind].length;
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
  const pageSize = STEL_ORDER_PROVIDER.pageSize || CONFIG.defaultPageSize;
  const maxPages = STEL_ORDER_PROVIDER.maxPages || CONFIG.defaultMaxPages;
  for (let page = 0; page < maxPages; page += 1) {
    const start = page * pageSize;
    const pageKey = `${endpoint}:${start}`;
    if (seenPages[pageKey]) throw new Error(`Paginación repetida en ${endpoint}.`);
    seenPages[pageKey] = true;
    const url = `${credentials.baseUrl}/${endpoint}?start=${start}&limit=${pageSize}`;
    const payload = mvpFetchJson(url, {
      headers: { APIKEY: credentials.apiKey, Accept: "application/json" },
      startedAt,
      deadlineMs: CONFIG.executionBudgetMs
    });
    if (!Array.isArray(payload)) throw new Error(`Respuesta no tabular en ${endpoint}.`);
    records.push(...payload);
    if (payload.length < pageSize) return records;
  }
  throw new Error(`Se superó el límite de páginas en ${endpoint}.`);
}