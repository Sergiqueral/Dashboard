// src/services/CacheHelper.gs
/**
 * Simple cache wrapper using ScriptCache.
 * Expires after CONFIG.cacheExpirationMs (default 5 min).
 */
function getCache(key) {
  const cache = CacheService.getScriptCache();
  const value = cache.get(key);
  return value ? JSON.parse(value) : null;
}

function setCache(key, obj) {
  const cache = CacheService.getScriptCache();
  const ttlSec = Math.floor((CONFIG.cacheExpirationMs || 300000) / 1000);
  cache.put(key, JSON.stringify(obj), ttlSec);
}
