/**
 * 13_DocumentLock.js
 * Nivel: Infraestructura (Servicios de Concurrencia)
 * Responsabilidad: Prevenir condiciones de carrera (race conditions) mediante el bloqueo del documento.
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const DocumentLock = (function() {

  /**
   * Ejecuta un callback manteniendo un candado (lock) sobre el documento para evitar ediciones concurrentes.
   *
   * @param {number} timeoutMs Tiempo máximo (ms) a esperar para obtener el candado.
   * @param {Function} callback Función a ejecutar mientras se mantiene el candado.
   * @return {*} Retorna el valor devuelto por el callback.
   * @throws {Error} Si no se puede obtener el candado en el tiempo especificado.
   */
  function withLock(timeoutMs, callback) {
    const lock = LockService.getDocumentLock();

    if (!lock.tryLock(timeoutMs)) {
      // RESOLUTOR DE DEPENDENCIAS: Usamos el módulo UiText que refactorizamos en 01_UiText.js
      const message = typeof UiText !== "undefined" && UiText.errors && UiText.errors.syncInProgress
        ? UiText.errors.syncInProgress
        : "El sistema está ocupado. Inténtalo de nuevo en unos segundos.";

      throw new Error(message);
    }

    try {
      return callback();
    } finally {
      // Bloque finally: Garantiza que el candado SIEMPRE se libere, incluso si el callback falla o lanza una excepción.
      lock.releaseLock();
    }
  }

  return Object.freeze({
    withLock
  });
})();