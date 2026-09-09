/**
 * 10_Http.js
 * Nivel: Infraestructura (Servicios)
 * Responsabilidad: Orquestar peticiones HTTP con resiliencia (reintentos, backoff exponencial).
 * Patrón: Namespace (IIFE) para ocultar las funciones auxiliares de cálculo y parseo.
 */

const Http = (function() {

  /**
   * PRIVADA: Extrae y valida el JSON de forma segura.
   */
  function parseJsonResponse_(response) {
    try {
      return JSON.parse(response.getContentText());
    } catch (error) {
      throw new SystemError("La respuesta HTTP no contiene JSON válido.", ErrorCodes.VALIDATION);
    }
  }

  /**
   * PRIVADA: Decide si un código HTTP merece un reintento.
   */
  function isRetryableStatus_(status) {
    return status === 408 || status === 429 || status >= 500;
  }

  /**
   * PRIVADA: Extrae la cabecera Retry-After si existe.
   */
  function getRetryAfterMs_(response) {
    if (!response || typeof response.getHeaders !== "function") return 0;

    const headers = response.getHeaders() || {};
    const value = headers["Retry-After"] || headers["retry-after"];

    if (value == null || value === "") return 0;

    const seconds = Number(value);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : 0;
  }

  /**
   * PRIVADA: Calcula los milisegundos de espera (Exponencial vs Retry-After).
   */
  function calculateBackoffDelay_(attempt, response) {
    const retryAfterMs = getRetryAfterMs_(response);
    const exponentialMs = CONFIG.retryBaseMs * Math.pow(2, attempt - 1);
    return Math.min(retryAfterMs || exponentialMs, CONFIG.retryMaxMs);
  }

  /**
   * PRIVADA: Clasifica un código de estado HTTP en un ErrorCodes.* estandarizado.
   */
  function classifyHttpStatus_(status) {
    if (status === 401 || status === 403) return ErrorCodes.AUTH;
    if (status === 429) return ErrorCodes.RATE_LIMIT;
    if (status >= 500) return ErrorCodes.SERVER;
    return ErrorCodes.UNKNOWN;
  }

  // Exponemos únicamente la función principal orquestadora
  return Object.freeze({
    /**
     * Orquesta una petición HTTP con reintentos y control de tiempo.
     * @param {string} url La dirección del endpoint.
     * @param {Object} options Opciones de la petición (method, headers, etc.).
     * @return {Object} El payload JSON parseado.
     */
    fetchJson: (url, options = {}) => {
      const attempts = options.attempts || CONFIG.httpAttempts;
      const startedAt = options.startedAt || Date.now();
      const deadlineMs = options.deadlineMs || CONFIG.executionBudgetMs;

      const request = {
        method: options.method || "get",
        headers: options.headers || {},
        muteHttpExceptions: true
      };

      for (let attempt = 1; attempt <= attempts; attempt++) {
        // Delegamos en el módulo de presupuesto (asegúrate de que enforceExecutionBudget esté disponible)
        if (typeof enforceExecutionBudget === "function") {
          enforceExecutionBudget(startedAt, deadlineMs);
        }

        const response = UrlFetchApp.fetch(url, request);
        const status = response.getResponseCode();

        if (status >= 200 && status < 300) {
          return parseJsonResponse_(response);
        }

        if (attempt < attempts && isRetryableStatus_(status)) {
          const delayMs = calculateBackoffDelay_(attempt, response);

          if (typeof enforceExecutionBudget === "function") {
            enforceExecutionBudget(startedAt, deadlineMs, delayMs);
          }

          if (typeof Utilities !== "undefined" && Utilities.sleep) {
            Utilities.sleep(delayMs);
          }
          continue;
        }

        throw new SystemError(`La petición HTTP respondió con estado ${status}.`, classifyHttpStatus_(status), { status });
      }

      throw new SystemError("La petición HTTP agotó sus reintentos.", ErrorCodes.NETWORK);
    }
  });
})();