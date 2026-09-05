/** Transporte HTTP común del . No conoce proveedores ni hojas. */
function mvpFetchJson(url, options) {
  const settings = options || {};
  const attempts = settings.attempts || CONFIG.httpAttempts;
  const startedAt = settings.startedAt || Date.now();
  const deadlineMs = settings.deadlineMs || CONFIG.executionBudgetMs;
  const request = {
    method: settings.method || "get",
    headers: settings.headers || {},
    muteHttpExceptions: true
  };

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (Date.now() - startedAt >= deadlineMs) throw new Error("Se agotó el presupuesto de ejecución HTTP.");
    const response = UrlFetchApp.fetch(url, request);
    const status = response.getResponseCode();
    const body = response.getContentText();
    if (status >= 200 && status < 300) {
      try {
        return JSON.parse(body);
      } catch (error) {
        throw new Error("La respuesta HTTP no contiene JSON válido.");
      }
    }
    if (attempt < attempts && (status === 408 || status === 429 || status >= 500)) {
      const retryAfterMs = getMvpRetryAfterMs(response);
      const exponentialMs = CONFIG.retryBaseMs * Math.pow(2, attempt - 1);
      const delayMs = Math.min(retryAfterMs || exponentialMs, CONFIG.retryMaxMs);
      if (Date.now() - startedAt + delayMs >= deadlineMs) {
        throw new Error("Se agotó el presupuesto de ejecución HTTP durante el backoff.");
      }
      if (typeof Utilities !== "undefined" && Utilities.sleep) Utilities.sleep(delayMs);
      continue;
    }
    throw new Error(`La petición HTTP respondió con estado ${status}.`);
  }
  throw new Error("La petición HTTP agotó sus reintentos.");
}

function getMvpRetryAfterMs(response) {
  if (!response || typeof response.getHeaders !== "function") return 0;
  const headers = response.getHeaders() || {};
  const value = headers["Retry-After"] || headers["retry-after"];
  if (value == null || value === "") return 0;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : 0;
}
