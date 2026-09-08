/**
 * 20_StelOrderAdapter.js
 * Adaptador Estandarizado para Stel Order.
 * Sigue el patrón modular para servir de plantilla a futuros proveedores.
 * Ninguna lógica de red, paginación o cruce de datos sale de este archivo.
 */

// ============================================================================
// BLOQUE 1: Configuración Interna y Contrato Hacia Afuera (La Interfaz)
// ============================================================================

const STEL_ORDER_SETTINGS = Object.freeze({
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

// El contrato público que consume 40_SyncGateway.js
const STEL_ORDER_PROVIDER = Object.freeze({
  id: "STEL_ORDER",
  label: "Stel Order",
  defaultBaseUrl: "https://app.stelorder.com/app",
  apiKeyProperty: "STEL_ORDER_API_KEY",
  baseUrlProperty: "STEL_ORDER_BASE_URL",

  testConnection: testStelOrderConnection,
  fetchData: orchestrateStelDataFetch // Se definirá en el Bloque 2
});

function testStelOrderConnection(credentials) {
  const endpoint = `${credentials.baseUrl}/clients?start=0&limit=1`;
  // Utilizamos el traductor de errores interno
  const payload = fetchStelApiWithTranslation_(endpoint, credentials, Date.now());

  if (!Array.isArray(payload)) {
    throw new Error("Stel Order devolvió una estructura irreconocible durante la prueba de conexión.");
  }
  return true;
}

// ============================================================================
// BLOQUE 2: El Orquestador Principal (fetchData)
// ============================================================================

/**
 * Función principal requerida por el contrato del Adaptador.
 * Coordina la estrategia de filtros de fecha y empaqueta el resultado en el modelo canónico.
 * @param {{apiKey: string, baseUrl: string}} credentials
 * @param {Object} options Opciones de sincronización (inyectadas por el Gateway)
 * @return {Object} {sales, purchases, refunds, expenses}
 */
function orchestrateStelDataFetch(credentials, options) {
  const startedAt = Date.now();

  // 1. ESTRATEGIA ANTI-BLOQUEO (Filtro Histórico Seguro)
  // Obtenemos los meses requeridos (o 24 por defecto como salvaguarda)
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

  // ... (El resto de la función sigue exactamente igual)
  const fiscalMap = buildFiscalMap_(credentials, startedAt, documentQuery);
  const endpoints = STEL_ORDER_SETTINGS.endpoints;
  const sales = fetchAndCrossReceipts_(endpoints.salesReceipts, "sales", fiscalMap, credentials, startedAt, receiptQuery);
  const purchases = fetchAndCrossReceipts_(endpoints.purchasesReceipts, "purchases", fiscalMap, credentials, startedAt, receiptQuery);
  const refunds = fetchAndCrossReceipts_(endpoints.refundsReceipts, "refunds", fiscalMap, credentials, startedAt, receiptQuery);

  const rawExpenses = fetchStelPaginated_(endpoints.expenses, credentials, startedAt, documentQuery);
  const expenses = rawExpenses.map(expense => translateBasicRecord_(expense, "expenses"));

  return {
    sales: sales,
    purchases: purchases,
    refunds: refunds,
    expenses: expenses
  };
}

// ============================================================================
// BLOQUE 3: Motor Fiscal (Facturas e Impuestos)
// ============================================================================

/**
 * Descarga las cabeceras de todas las facturas y construye un diccionario O(1).
 * Su única misión es tener la verdad tributaria lista para cuando los recibos pregunten.
 * @param {Object} credentials
 * @param {number} startedAt
 * @param {string} queryString Filtro de fecha para limitar la descarga
 * @return {Object} Diccionario { "RefFactura": { total: 1000, tax: 210, date: "2026..." } }
 */
function buildFiscalMap_(credentials, startedAt, queryString) {
  const endpoints = STEL_ORDER_SETTINGS.endpoints;

  // Bajamos las tres colecciones de cabeceras.
  // Podrían ser grandes, pero como no bajamos las "lines" (desglose de productos), el JSON es ligero.
  const allInvoices = [
    ...fetchStelPaginated_(endpoints.salesInvoices, credentials, startedAt, queryString),
    ...fetchStelPaginated_(endpoints.purchasesInvoices, credentials, startedAt, queryString),
    ...fetchStelPaginated_(endpoints.refundsInvoices, credentials, startedAt, queryString)
  ];

  return allInvoices.reduce((map, inv) => {
    // Usamos el ID relacional puro como clave principal
    if (inv.id) {
      map[inv.id] = {
        total: normalizeNumber(inv.total || inv.amount || inv["total-amount"], 0),
        tax: normalizeNumber(inv.tax || inv["tax-amount"] || inv["tax-total-amount"], 0),
        date: inv.date || inv["invoice-date"]
      };
    }
    return map;
  }, {});
}

// ============================================================================
// BLOQUE 4: Motor de Tesorería y Cruce (Recibos)
// ============================================================================

/**
 * Descarga una colección de recibos, la cruza con el mapa fiscal y devuelve registros canónicos.
 */
function fetchAndCrossReceipts_(endpoint, kind, fiscalMap, credentials, startedAt, queryString) {
  const receipts = fetchStelPaginated_(endpoint, credentials, startedAt, queryString);
  return receipts.map(receipt => translateReceiptWithTax_(receipt, kind, fiscalMap));
}

/**
 * EL TRADUCTOR CORE: Aplica la regla de negocio de proporcionalidad.
 * Recibo = Dinero real. Factura (fiscalMap) = Impuesto real.
 */
function translateReceiptWithTax_(receipt, kind, fiscalMap) {
  const source = receipt || {};

  // 1. Extracción de Identidades (Tolerante a fallos)
  const thirdParty = source.customer || source.supplier || source["customer-name"] || source["supplier-name"] || "Desconocido";

  // Buscamos la factura madre a través de la ID relacional fuerte de Stel Order
  const parentId = source["original-element-id"];
  const parentInvoice = fiscalMap[parentId]; // Cruce O(1) usando el ID numérico

  // Referencia puramente visual para mostrar en el Dashboard
  const parentRef = source["full-reference"] || source.reference || (parentId ? `ID-${parentId}` : `ID-${source.id}`);

  // 2. Valores Base de Tesorería (Lo que dice el Recibo)
  const receiptTotal = normalizeNumber(source.total || source.amount || source["total-amount"], 0);

  // 3. Cruce Fiscal (Lo que dice la Factura Madre)
  let inferredTax = 0;

  // CORRECCIÓN MATEMÁTICA: Usamos valores absolutos para evitar inversiones de signo si el ERP mezcla signos.
  if (parentInvoice && Math.abs(parentInvoice.total) > 0) {
    const ratio = Math.abs(receiptTotal) / Math.abs(parentInvoice.total);
    // El impuesto inferido mantiene el mismo signo matemático que tenía en la factura madre
    inferredTax = parentInvoice.tax * ratio;
  }

  // 4. Asignación de Fechas (Dual Engine)
  // La Fecha Fiscal (date) DEBE ser la de la factura si existe, o el sistema no cuadrará el IVA trimestral.
  const fiscalDate = (parentInvoice && parentInvoice.date) ? parentInvoice.date : (source.date || source["payment-term-date"]);

  // 5. Construcción y Normalización Canónica (vía 11_Converters.js)
  return buildCanonicalRecord({
    id: source.id,
    reference: parentRef, // Usamos el string visual
    date: fiscalDate, // Obligaciones Fiscales
    concept: source.description || source.concept || source.observations || source["full-reference"] || "Recibo importado",
    rawTotal: receiptTotal,
    rawTax: inferredTax,
    paymentDate: source["payment-date"] || source.date, // Realidad Bancaria
    dueDate: source["payment-term-date"] || source.date, // Previsión de Tesorería
    isPaid: Boolean(source.paid || source["is-paid"]),
    thirdParty,
    category: kind.toUpperCase(),
    status: "PROCESADO"
  }, kind, STEL_ORDER_PROVIDER.id);
}

/**
 * Traductor Simplificado (Fallback) para colecciones que no tienen estructura Dual (ej. Gastos simples).
 * Solo lee el documento presente y asume que total = base (o que no hay impuestos complejos).
 */
function translateBasicRecord_(record, kind) {
  const source = record || {};
  const thirdParty = source.customer || source.supplier || source["customer-name"] || source["supplier-name"] || "Desconocido";
  const rawTotal = normalizeNumber(source.total || source.amount || source["total-amount"], 0);
  const rawTax = normalizeNumber(source.tax || source["tax-amount"] || source["tax-total-amount"], 0);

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

// ============================================================================
// BLOQUE 5: Infraestructura de Red y Gestión de Errores Específicos
// ============================================================================

/**
 * Orquesta la paginación completa de un endpoint de Stel Order.
 * Combina todos los resultados en un único array en memoria.
 * @param {string} endpoint Nombre del recurso (ej. "ordinaryInvoices")
 * @param {Object} credentials Credenciales del proveedor
 * @param {number} startedAt Marca de tiempo de inicio (para el Presupuesto de Ejecución)
 * @param {string} queryString Parámetros extra (ej. "start-date=2026-01-01T...")
 */
function fetchStelPaginated_(endpoint, credentials, startedAt, queryString = "") {
  const records = [];
  const pageSize = STEL_ORDER_SETTINGS.pageSize;
  const maxPages = STEL_ORDER_SETTINGS.maxPages;

  for (let page = 0; page < maxPages; page += 1) {
    const start = page * pageSize;
    // Anexamos el queryString (filtros de fecha) si existe para no agotar la API
    const filterStr = queryString ? `&${queryString}` : '';
    const url = `${credentials.baseUrl}/${endpoint}?start=${start}&limit=${pageSize}${filterStr}`;

    // Llamada con control de errores específico del proveedor
    const payload = fetchStelApiWithTranslation_(url, credentials, startedAt);

    if (!Array.isArray(payload)) {
      throw new Error(`Stel Order devolvió una respuesta no tabular al consultar: ${endpoint}.`);
    }

    records.push(...payload);

    // Si la página devuelve menos elementos que el límite, hemos llegado al final
    if (payload.length < pageSize) {
      return records;
    }
  }

  throw new Error(`Se superó el límite de seguridad de ${maxPages} páginas al consultar ${endpoint}. Sincroniza un rango de fechas menor.`);
}

/**
 * Wrapper HTTP que intercepta fallos y traduce los errores técnicos
 * de la API de Stel Order a mensajes amigables para el usuario.
 */
function fetchStelApiWithTranslation_(url, credentials, startedAt) {
  try {
    // 10_Http.js se encarga del backoff (reintentos) y de vigilar el tiempo máximo
    return fetchJson(url, {
      headers: { APIKEY: credentials.apiKey, Accept: "application/json" },
      startedAt: startedAt
    });

  } catch (originalError) {
    const errorMsg = originalError.message || "";

    // TRADUCCIÓN DE ERRORES CONOCIDOS DE LA API
    if (errorMsg.includes("401") || errorMsg.includes("403")) {
      throw new Error("Acceso denegado: Comprueba que tu API KEY de Stel Order sea correcta y tenga permisos.");
    }
    if (errorMsg.includes("429") || errorMsg.includes("limit exceeded") || errorMsg.includes("Too Many Requests")) {
      throw new Error("Límite de la API alcanzado: Stel Order ha pausado las descargas por seguridad. Por favor, espera un par de minutos antes de volver a sincronizar.");
    }
    if (errorMsg.includes("500") || errorMsg.includes("503") || errorMsg.includes("504")) {
      throw new Error("Los servidores de Stel Order están experimentando problemas o no responden. Inténtalo más tarde.");
    }

    // Si no reconocemos el error, lo pasamos formateado
    throw new Error(`Error al conectar con Stel Order: ${errorMsg}`);
  }
}

// ============================================================================
// BLOQUE 6: Controles de Sanidad (Sanity Checks) del Entorno Global
// ============================================================================

// Si estamos en el entorno de Apps Script y los archivos se han cargado en el orden correcto,
// estas dependencias globales deberían existir. Si no, lanzamos un error claro
// al guardar/compilar en lugar de fallar crípticamente durante una ejecución.

(function checkDependencies() {
  if (typeof fetchJson !== "function") {
    console.error("CRÍTICO: 20_StelOrderAdapter.js depende de fetchJson() de 10_Http.js, pero no se ha encontrado en el entorno global.");
  }
  if (typeof buildCanonicalRecord !== "function") {
    console.error("CRÍTICO: 20_StelOrderAdapter.js depende de buildCanonicalRecord() de 11_Converters.js, pero no se ha encontrado en el entorno global.");
  }
})();
