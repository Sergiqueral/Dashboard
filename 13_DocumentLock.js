/**
 * Executes a callback while holding a document lock to avoid concurrent edits.
 *
 * @param {number} timeoutMs Maximum time (ms) to wait for the lock.
 * @param {Function} callback Function to execute while the lock is held.
 * @return {*} Returns whatever the callback returns.
 * @throws {Error} If the lock cannot be obtained within the timeout.
 */
function withDocumentLock(timeoutMs, callback) {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(timeoutMs)) {
    const message = typeof UI_TEXT !== "undefined" && UI_TEXT.errors && UI_TEXT.errors.syncInProgress
      ? UI_TEXT.errors.syncInProgress
      : "El sistema está ocupado. Inténtalo de nuevo en unos segundos.";
    throw new Error(message);
  }
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}
