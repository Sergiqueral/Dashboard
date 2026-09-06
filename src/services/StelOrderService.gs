// src/services/StelOrderService.gs
/**
 * Servicio de integración con la API STEL Order.
 * Provee funciones CRUD para los recursos principales: clientes, ventas, compras, gastos y abonos.
 * Utiliza HttpHelper y CacheHelper para manejo de peticiones y caché.
 */

/**
 * Obtiene la configuración del proveedor activo.
 * La configuración debe estar presente en CONFIG.providers bajo la clave del proveedor activo.
 */
function getActiveProviderConfig() {
  const providerName = getActiveProviderName();
  if (!providerName) {
    throw new Error('No active provider configured (ACTIVE_PROVIDER property)');
  }
  const prov = CONFIG.providers[providerName];
  if (!prov) {
    throw new Error(`Provider configuration for "${providerName}" not found`);
  }
  return prov;
}

/**
 * Construye la URL completa a partir del path relativo del endpoint.
 * @param {string} path Ruta relativa, por ejemplo '/clients' o '/sales/123'.
 */
function buildUrl(path) {
  const prov = getActiveProviderConfig();
  // Aseguramos que el path siempre inicie con '/'
  const cleanPath = path.startsWith('/') ? path : '/' + path;
  return prov.baseUrl.replace(/\/+$/, '') + cleanPath;
}

/**
 * Obtiene la lista de recursos de un tipo dado.
 * Utiliza caché (CacheService) para evitar llamadas repetitivas dentro del TTL configurado.
 * @param {string} entity Nombre del recurso (p. ej. 'clients', 'sales').
 */
function listEntity(entity) {
  const cacheKey = `${entity}_list`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const url = buildUrl(`/${entity}`);
  const data = httpRequest(url, 'GET');
  setCache(cacheKey, data);
  return data;
}

/**
 * Obtiene un recurso por su ID.
 * @param {string} entity Nombre del recurso.
 * @param {string|number} id Identificador único del recurso.
 */
function getEntity(entity, id) {
  const cacheKey = `${entity}_detail_${id}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const url = buildUrl(`/${entity}/${id}`);
  const data = httpRequest(url, 'GET');
  setCache(cacheKey, data);
  return data;
}

/**
 * Crea un nuevo recurso.
 * @param {string} entity Nombre del recurso.
 * @param {object} payload Objeto JS que será enviado como JSON en el cuerpo.
 */
function createEntity(entity, payload) {
  const url = buildUrl(`/${entity}`);
  const data = httpRequest(url, 'POST', payload);
  // Invalida caché lista del recurso (posible nuevo ítem).
  const listCacheKey = `${entity}_list`;
  CacheService.getScriptCache().remove(listCacheKey);
  return data;
}

/**
 * Actualiza un recurso existente.
 * @param {string} entity Nombre del recurso.
 * @param {string|number} id Identificador del recurso.
 * @param {object} payload Objeto con los campos a actualizar.
 */
function updateEntity(entity, id, payload) {
  const url = buildUrl(`/${entity}/${id}`);
  const data = httpRequest(url, 'PUT', payload);
  // Invalida cachés relacionados.
  const cacheKey = `${entity}_detail_${id}`;
  CacheService.getScriptCache().remove(cacheKey);
  const listCacheKey = `${entity}_list`;
  CacheService.getScriptCache().remove(listCacheKey);
  return data;
}

/**
 * Elimina un recurso.
 * @param {string} entity Nombre del recurso.
 * @param {string|number} id Identificador del recurso a eliminar.
 */
function deleteEntity(entity, id) {
  const url = buildUrl(`/${entity}/${id}`);
  const data = httpRequest(url, 'DELETE');
  // Invalida cachés.
  const cacheKey = `${entity}_detail_${id}`;
  CacheService.getScriptCache().remove(cacheKey);
  const listCacheKey = `${entity}_list`;
  CacheService.getScriptCache().remove(listCacheKey);
  return data;
}

/*** Wrappers específicos para cada recurso ***/

// CLIENTES
function listClients() { return listEntity('clients'); }
function getClient(id) { return getEntity('clients', id); }
function createClient(payload) { return createEntity('clients', payload); }
function updateClient(id, payload) { return updateEntity('clients', id, payload); }
function deleteClient(id) { return deleteEntity('clients', id); }

// VENTAS (sales)
function listSales() { return listEntity('sales'); }
function getSale(id) { return getEntity('sales', id); }
function createSale(payload) { return createEntity('sales', payload); }
function updateSale(id, payload) { return updateEntity('sales', id, payload); }
function deleteSale(id) { return deleteEntity('sales', id); }

// COMPRAS (purchases)
function listPurchases() { return listEntity('purchases'); }
function getPurchase(id) { return getEntity('purchases', id); }
function createPurchase(payload) { return createEntity('purchases', payload); }
function updatePurchase(id, payload) { return updateEntity('purchases', id, payload); }
function deletePurchase(id) { return deleteEntity('purchases', id); }

// GASTOS (expenses)
function listExpenses() { return listEntity('expenses'); }
function getExpense(id) { return getEntity('expenses', id); }
function createExpense(payload) { return createEntity('expenses', payload); }
function updateExpense(id, payload) { return updateEntity('expenses', id, payload); }
function deleteExpense(id) { return deleteEntity('expenses', id); }

// ABONOS (payments)
function listPayments() { return listEntity('payments'); }
function getPayment(id) { return getEntity('payments', id); }
function createPayment(payload) { return createEntity('payments', payload); }
function updatePayment(id, payload) { return updateEntity('payments', id, payload); }
function deletePayment(id) { return deleteEntity('payments', id); }

/**
 * Exportar símbolos (solo para entornos TypeScript/ES6). En Apps Script puro los símbolos son globales.
 */
export {
  listClients, getClient, createClient, updateClient, deleteClient,
  listSales, getSale, createSale, updateSale, deleteSale,
  listPurchases, getPurchase, createPurchase, updatePurchase, deletePurchase,
  listExpenses, getExpense, createExpense, updateExpense, deleteExpense,
  listPayments, getPayment, createPayment, updatePayment, deletePayment
};
