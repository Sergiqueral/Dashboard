/**
 * Enforce execution budget to avoid exceeding Google Apps Script runtime limits.
 * Throws an error if the remaining time is insufficient.
 *
 * @param {number} startedAt   Timestamp (ms) when the script started.
 * @param {number} deadlineMs Maximum allowed duration (ms).
 * @param {number} projectedDelayMs Additional time we expect to consume.
 */
function enforceExecutionBudget(startedAt, deadlineMs, projectedDelayMs = 0) {
  if (Date.now() - startedAt + projectedDelayMs >= deadlineMs) {
    throw new Error('Se agotó el presupuesto de tiempo de ejecución del sistema.');
  }
}
