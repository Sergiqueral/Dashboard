/**
 * 10_Http.js
 * Nivel: Infraestructura (Servicios)
 * Responsabilidad: Orquestar peticiones HTTP con resiliencia (reintentos, backoff exponencial).
 * Patrón: Namespace (IIFE) para ocultar las funciones auxiliares de cálculo y parseo.
 */

const Http = (function () {
  /**
   * PRIVADA: Extrae y valida el JSON de forma segura.
   * Maneja respuestas 204/205 No Content o cuerpos vacíos devolviendo null.
   */
  function parseJsonResponse_(response) {
    const status =
      response && typeof response.getResponseCode === "function"
        ? response.getResponseCode()
        : null;
    const content =
      response && typeof response.getContentText === "function"
        ? response.getContentText()
        : "";

    if (
      status === 204 ||
      status === 205 ||
      (content != null && content.trim() === "")
    ) {
      return null;
    }

    try {
      return JSON.parse(content);
    } catch (error) {
      throw new SystemError(
        "La respuesta HTTP no contiene JSON válido.",
        ErrorCodes.VALIDATION,
        {
          status,
          contentPreview:
            typeof content === "string" ? content.slice(0, 100) : "",
        },
      );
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
     * Orquesta un LOTE de peticiones HTTP independientes en paralelo (UrlFetchApp.fetchAll),
     * conservando la misma resiliencia (reintentos + backoff) que fetchJson pero reduciendo
     * drásticamente la latencia de red cuando varias peticiones no dependen entre sí
     * (p.ej. varios endpoints o varias páginas de un mismo endpoint).
     * @param {Array<{url:string, method?:string, headers?:Object}>} requests Peticiones a resolver.
     * @param {Object} options Opciones compartidas (attempts, startedAt, deadlineMs).
     * @return {Array<Object>} Los payloads JSON parseados, en el mismo orden que `requests`.
     */
    fetchJsonBatch: (requests, options = {}) => {
      if (!Array.isArray(requests) || requests.length === 0) return [];

      const attempts = options.attempts || CONFIG.httpAttempts;
      const startedAt = options.startedAt || Date.now();
      const deadlineMs =
        options.deadlineMs || CONFIG.quotas.scriptExecutionMaxMs;

      const results = new Array(requests.length);
      let pending = requests.map((req, index) => ({ index, req }));

      for (
        let attempt = 1;
        attempt <= attempts && pending.length > 0;
        attempt++
      ) {
        if (
          typeof ExecutionBudget !== "undefined" &&
          typeof ExecutionBudget.enforce === "function"
        ) {
          ExecutionBudget.enforce(startedAt, deadlineMs);
        }

        const fetchRequests = pending.map((item) => ({
          url: item.req.url,
          method: item.req.method || "get",
          headers: item.req.headers || {},
          muteHttpExceptions: true,
        }));

        const responses = UrlFetchApp.fetchAll(fetchRequests);
        const nextPending = [];
        let maxDelayMs = 0;
        let firstError = null;

        responses.forEach((response, i) => {
          const item = pending[i];
          const status = response.getResponseCode();

          if (status >= 200 && status < 300) {
            results[item.index] = parseJsonResponse_(response);
            return;
          }

          if (attempt < attempts && isRetryableStatus_(status)) {
            maxDelayMs = Math.max(
              maxDelayMs,
              calculateBackoffDelay_(attempt, response),
            );
            nextPending.push(item);
            return;
          }

          if (!firstError) {
            firstError = new SystemError(
              `La petición HTTP respondió con estado ${status}.`,
              classifyHttpStatus_(status),
              { status, url: item.req.url },
            );
          }
        });

        // Fallo no recuperable en alguna petición del lote: abortamos igual que fetchJson (fail-fast).
        if (firstError) throw firstError;

        pending = nextPending;

        if (pending.length > 0) {
          if (
            typeof ExecutionBudget !== "undefined" &&
            typeof ExecutionBudget.enforce === "function"
          ) {
            ExecutionBudget.enforce(startedAt, deadlineMs, maxDelayMs);
          }
          if (typeof Utilities !== "undefined" && Utilities.sleep) {
            Utilities.sleep(maxDelayMs);
          }
        }
      }

      if (pending.length > 0) {
        throw new SystemError(
          "La petición HTTP agotó sus reintentos.",
          ErrorCodes.NETWORK,
        );
      }

      return results;
    },

    /**
     * Orquesta una petición HTTP con reintentos y control de tiempo.
     * @param {string} url La dirección del endpoint.
     * @param {Object} options Opciones de la petición (method, headers, etc.).
     * @return {Object} El payload JSON parseado.
     */
    fetchJson: (url, options = {}) => {
      const attempts = options.attempts || CONFIG.httpAttempts;
      const startedAt = options.startedAt || Date.now();
      const deadlineMs =
        options.deadlineMs || CONFIG.quotas.scriptExecutionMaxMs;

      const request = {
        method: options.method || "get",
        headers: options.headers || {},
        muteHttpExceptions: true,
      };

      for (let attempt = 1; attempt <= attempts; attempt++) {
        // Delegamos en el módulo de presupuesto ExecutionBudget
        if (
          typeof ExecutionBudget !== "undefined" &&
          typeof ExecutionBudget.enforce === "function"
        ) {
          ExecutionBudget.enforce(startedAt, deadlineMs);
        }

        let response;
        try {
          response = UrlFetchApp.fetch(url, request);
        } catch (networkError) {
          if (attempt < attempts) {
            const delayMs = calculateBackoffDelay_(attempt);
            if (
              typeof ExecutionBudget !== "undefined" &&
              typeof ExecutionBudget.enforce === "function"
            ) {
              ExecutionBudget.enforce(startedAt, deadlineMs, delayMs);
            }
            if (typeof Utilities !== "undefined" && Utilities.sleep) {
              Utilities.sleep(delayMs);
            }
            continue;
          }
          throw new SystemError(
            `Fallo de conexión en petición HTTP: ${networkError.message}`,
            ErrorCodes.NETWORK,
            { originalError: networkError.message, url },
          );
        }
        const status = response.getResponseCode();

        if (status >= 200 && status < 300) {
          return parseJsonResponse_(response);
        }

        if (attempt < attempts && isRetryableStatus_(status)) {
          const delayMs = calculateBackoffDelay_(attempt, response);

          if (
            typeof ExecutionBudget !== "undefined" &&
            typeof ExecutionBudget.enforce === "function"
          ) {
            ExecutionBudget.enforce(startedAt, deadlineMs, delayMs);
          }

          if (typeof Utilities !== "undefined" && Utilities.sleep) {
            Utilities.sleep(delayMs);
          }
          continue;
        }

        throw new SystemError(
          `La petición HTTP respondió con estado ${status}.`,
          classifyHttpStatus_(status),
          { status },
        );
      }

      throw new SystemError(
        "La petición HTTP agotó sus reintentos.",
        ErrorCodes.NETWORK,
      );
    },
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.Http = Http;
}
