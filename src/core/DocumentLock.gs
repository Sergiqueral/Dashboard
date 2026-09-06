// src/core/DocumentLock.gs
/**
 * Ejecuta una función mientras mantiene un bloqueo de documento para evitar
 * ediciones concurrentes.
 *
 * @param {number} timeoutMs Máximo tiempo (ms) a esperar para obtener el lock.
 * @param {Function} callback Función a ejecutar bajo el lock.
 * @return {*} Valor devuelto por la callback.
 * @throws {Error} Si no se consigue el lock dentro del timeout.
 */
function withDocumentLock(timeoutMs, callback) {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(timeoutMs)) {
    throw new Error('El sistema está ocupado. Inténtalo de nuevo en unos segundos.');
  }
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}
