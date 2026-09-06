// src/services/LogHelper.gs
/**
 * Simple logging helper that writes messages to the "Logs" sheet.
 * Levels: INFO, WARN, ERROR.
 */
function writeLog(level, message) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetName = CONFIG.sheets.logs;
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      throw new Error('Log sheet "' + sheetName + '" not found');
    }
    const timestamp = new Date();
    sheet.appendRow([timestamp, level, message]);
  } catch (e) {
    // If logging itself fails, fallback to console (visible in execution log)
    console.error('Logging failed:', e);
  }
}

function logInfo(message) {
  writeLog('INFO', message);
}

function logWarn(message) {
  writeLog('WARN', message);
}

function logError(message) {
  writeLog('ERROR', message);
}
