// src/services/HttpHelper.gs
/**
 * Perform an HTTP request with retry and exponential backoff.
 * Uses configuration from CONFIG (httpAttempts, retryBaseMs, retryMaxMs).
 * Returns the parsed JSON response or throws an error.
 */
function httpRequest(url, method, payload) {
  const cfg = CONFIG; // global from Config.js
  const attempts = cfg.httpAttempts || 1;
  const baseMs = cfg.retryBaseMs || 1000;
  const maxMs = cfg.retryMaxMs || 10000;
  const apiKey = getApiKey(); // defined in StelOrderService.gs (shared)

  const options = {
    method: method,
    muteHttpExceptions: true,
    headers: {
      'APIKEY': apiKey,
      'Content-Type': 'application/json'
    }
  };
  if (payload) {
    options.payload = JSON.stringify(payload);
  }

  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = UrlFetchApp.fetch(url, options);
      const code = response.getResponseCode();
      if (code >= 200 && code < 300) {
        const text = response.getContentText();
        return JSON.parse(text);
      } else {
        // treat non-2xx as error
        lastError = new Error('HTTP ' + code + ': ' + response.getContentText());
      }
    } catch (e) {
      lastError = e;
    }
    // backoff for next attempt if not last
    if (attempt < attempts) {
      const delay = Math.min(baseMs * Math.pow(2, attempt - 1), maxMs);
      Utilities.sleep(delay);
    }
  }
  // after retries, throw
  throw lastError;
}

/**
 * Retrieve the API key from script properties.
 */
function getApiKey() {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('STEL_API_KEY');
  if (!key) {
    throw new Error('STEL_API_KEY not set in ScriptProperties');
  }
  return key;
}
