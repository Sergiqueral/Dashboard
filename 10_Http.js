/**
 * Orquesta una petición HTTP con reintentos y control de tiempo.
 */
function fetchJson(url, options = {}) {
  const attempts = options.attempts || CONFIG.httpAttempts;
  const startedAt = options.startedAt || Date.now();
  const deadlineMs = options.deadlineMs || CONFIG.executionBudgetMs;

  const request = {
    method: options.method || "get",
    headers: options.headers || {},
    muteHttpExceptions: true
  };

  for (let attempt = 1; attempt <= attempts; attempt++) {
    // ¡Llamada al soldado de élite del Core!
    enforceExecutionBudget(startedAt, deadlineMs);

    const response = UrlFetchApp.fetch(url, request);
    const status = response.getResponseCode();

    if (status >= 200 && status < 300) {
      return parseJsonResponse(response);
    }

    if (attempt < attempts && isRetryableStatus(status)) {
      const delayMs = calculateBackoffDelay(attempt, response);
      // ¡Otra llamada al Core!
      enforceExecutionBudget(startedAt, deadlineMs, delayMs);

      if (typeof Utilities !== "undefined" && Utilities.sleep) Utilities.sleep(delayMs);
      continue;
    }

    throw new Error(`La petición HTTP respondió con estado ${status}.`);
  }

  throw new Error("La petición HTTP agotó sus reintentos.");
}

/**
 * Extrae y valida el JSON de forma segura.
 */
function parseJsonResponse(response) {
  try {
    return JSON.parse(response.getContentText());
  } catch (error) {
    throw new Error("La respuesta HTTP no contiene JSON válido.");
  }
}

/**
 * Decide si un código HTTP merece un reintento.
 */
function isRetryableStatus(status) {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Calcula los milisegundos de espera (Exponencial vs Retry-After).
 */
function calculateBackoffDelay(attempt, response) {
  const retryAfterMs = getMvpRetryAfterMs(response);
  const exponentialMs = CONFIG.retryBaseMs * Math.pow(2, attempt - 1);
  return Math.min(retryAfterMs || exponentialMs, CONFIG.retryMaxMs);
}

/**
 * Extrae la cabecera Retry-After si existe.
 */
function getMvpRetryAfterMs(response) {
  if (!response || typeof response.getHeaders !== "function") return 0;

  const headers = response.getHeaders() || {};
  const value = headers["Retry-After"] || headers["retry-after"];

  if (value == null || value === "") return 0;

  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : 0;
}