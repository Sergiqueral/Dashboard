/**
 * 14_ExecutionBudget.js
 * Nivel: Infraestructura (Servicios de Ejecución)
 * Responsabilidad: Prevenir el cierre abrupto de Apps Script vigilando el tiempo máximo de ejecución.
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 */

const ExecutionBudget = (function () {
  /**
   * Vigila el presupuesto de tiempo de ejecución para evitar exceder los límites de Google Apps Script.
   * Lanza un error controlado si el tiempo restante es insuficiente.
   *
   * @param {number} startedAt Timestamp (ms) en el que comenzó la transacción.
   * @param {number} deadlineMs Duración máxima permitida (ms) total.
   * @param {number} [projectedDelayMs=0] Tiempo adicional (ms) que esperamos consumir en la siguiente operación.
   * @throws {Error} Si el tiempo consumido + proyectado excede el límite permitido.
   */
  function enforce(startedAt, deadlineMs, projectedDelayMs = 0) {
    if (Date.now() - startedAt + projectedDelayMs >= deadlineMs) {
      throw new SystemError(
        "Se agotó el presupuesto de tiempo de ejecución del sistema. Por favor, intenta procesar un rango de fechas menor.",
        ErrorCodes.TIMEOUT,
      );
    }
  }

  return Object.freeze({
    enforce,
  });
})();

/**
 * Función global auxiliar retrocompatible para llamadas desde 10_Http.js y otros módulos.
 * Delega directamente en el método inmutable ExecutionBudget.enforce().
 *
 * @param {number} startedAt
 * @param {number} deadlineMs
 * @param {number} [projectedDelayMs=0]
 */
function enforceExecutionBudget(startedAt, deadlineMs, projectedDelayMs) {
  return ExecutionBudget.enforce(startedAt, deadlineMs, projectedDelayMs);
}

if (typeof globalThis !== "undefined") {
  globalThis.ExecutionBudget = ExecutionBudget;
  globalThis.enforceExecutionBudget = enforceExecutionBudget;
}
