/**
 * ============================================================================
 * 10_LicenseDatabase.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Base de Datos de Licencias (Spreadsheet Master)
 * Responsabilidad: Creación, diseño corporativo, registro, activación,
 * vinculación y revocación de licencias comerciales.
 * ============================================================================
 */

const LicenseDatabase = (function () {

  const SHEET_NAME = (typeof ServerConfig !== "undefined" && ServerConfig.sheets && ServerConfig.sheets.licenses)
    ? ServerConfig.sheets.licenses
    : "Licencias_Serveix";

  const COLUMNS = Object.freeze([
    "Clave_Licencia",
    "Modulo",
    "Email_Cliente",
    "Empresa_Cliente",
    "Fecha_Emision",
    "Estado",
    "ID_Spreadsheet",
    "Fecha_Activacion",
    "Notas"
  ]);

  /**
   * Obtiene o crea con diseño visual corporativo la hoja maestra de licencias.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} [ss]
   * @return {GoogleAppsScript.Spreadsheet.Sheet}
   */
  function getOrCreateSheet(ss) {
    const targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
    let sheet = targetSs.getSheetByName(SHEET_NAME);

    if (!sheet) {
      sheet = targetSs.insertSheet(SHEET_NAME);
      sheet.setTabColor("#0284c7");
      sheet.setHiddenGridlines(false);

      // Cabecera principal corporativa
      const titleRange = sheet.getRange("B2:J2");
      titleRange.merge();
      titleRange.setValue("🔐 PANEL MAESTRO DE CONTROL DE LICENCIAS · SERVEIX");
      titleRange.setBackground("#0f172a");
      titleRange.setFontColor("#ffffff");
      titleRange.setFontWeight("bold");
      titleRange.setFontSize(12);
      titleRange.setHorizontalAlignment("center");
      titleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(2, 42);

      // Cabeceras de columnas
      const headerRange = sheet.getRange(3, 2, 1, COLUMNS.length);
      headerRange.setValues([COLUMNS]);
      headerRange.setBackground("#e2e8f0");
      headerRange.setFontColor("#1e293b");
      headerRange.setFontWeight("bold");
      headerRange.setFontSize(9.5);
      headerRange.setVerticalAlignment("middle");
      sheet.setRowHeight(3, 28);
      headerRange.setBorder(true, true, true, true, true, true, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID);

      // Ajuste de anchura de columnas
      sheet.setColumnWidth(1, 20);   // Margen A
      sheet.setColumnWidth(2, 210);  // Clave Licencia
      sheet.setColumnWidth(3, 140);  // Modulo
      sheet.setColumnWidth(4, 210);  // Email Cliente
      sheet.setColumnWidth(5, 190);  // Empresa Cliente
      sheet.setColumnWidth(6, 130);  // Fecha Emision
      sheet.setColumnWidth(7, 110);  // Estado
      sheet.setColumnWidth(8, 260);  // ID Spreadsheet
      sheet.setColumnWidth(9, 140);  // Fecha Activacion
      sheet.setColumnWidth(10, 240); // Notas
    }

    return sheet;
  }

  /**
   * Genera una clave criptográfica legible (ej. STEL-XXXX-XXXX-XXXX).
   * Utiliza caracteres sin ambigüedad visual (evita 0, O, 1, I).
   *
   * @param {string} [prefix]
   * @return {string}
   */
  function generateKey(prefix) {
    const pfx = (prefix || "STEL").toUpperCase().trim();
    const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    function randomBlock(len) {
      let res = "";
      for (let i = 0; i < len; i++) {
        res += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return res;
    }

    return `${pfx}-${randomBlock(4)}-${randomBlock(4)}-${randomBlock(4)}`;
  }

  /**
   * Emite una nueva licencia y la registra en la hoja maestra.
   *
   * @param {string} email - Email del comprador.
   * @param {string} company - Nombre de la empresa o cliente.
   * @param {string} [module="STEL_ORDER"] - Identificador del módulo.
   * @param {string} [notes] - Notas internas.
   * @return {Object} Datos de la licencia emitida.
   */
  function issueLicense(email, company, module, notes) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateSheet(ss);

    const targetModule = (module || "STEL_ORDER").toUpperCase().trim();
    const prefix = targetModule === "STEL_ORDER" ? "STEL" : targetModule.substring(0, 4);
    const key = generateKey(prefix);

    const tz = (typeof Session !== "undefined" && Session.getScriptTimeZone()) || "GMT+1";
    const emissionDate = (typeof Utilities !== "undefined")
      ? Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm")
      : new Date().toISOString();

    const newRow = [
      key,
      targetModule,
      (email || "").trim().toLowerCase(),
      (company || "").trim(),
      emissionDate,
      "EMITIDA",
      "", // ID_Spreadsheet inicial vacío
      "", // Fecha_Activacion inicial vacía
      notes || "Venta SERVEIX"
    ];

    const nextRow = Math.max(sheet.getLastRow() + 1, 4);
    const rowRange = sheet.getRange(nextRow, 2, 1, newRow.length);
    rowRange.setValues([newRow]);
    rowRange.setFontSize(9.5);
    rowRange.setVerticalAlignment("middle");
    sheet.setRowHeight(nextRow, 24);

    // Formato visual de fila
    sheet.getRange(nextRow, 2).setFontWeight("bold").setFontColor("#0284c7"); // Clave azul
    sheet.getRange(nextRow, 7).setBackground("#fef3c7").setFontColor("#92400e").setFontWeight("bold"); // EMITIDA en amarillo

    return {
      key: key,
      module: targetModule,
      email: (email || "").trim().toLowerCase(),
      company: (company || "").trim(),
      emissionDate: emissionDate,
      status: "EMITIDA"
    };
  }

  /**
   * Valida y activa una clave de licencia asociándola al Spreadsheet del cliente.
   *
   * @param {string} key - Clave a activar.
   * @param {string} spreadsheetId - ID del Spreadsheet del cliente.
   * @param {string} [userEmail] - Email del usuario que activa.
   * @param {string} [module] - Módulo opcional a verificar.
   * @return {{success: boolean, message: string, reason?: string, module?: string, company?: string, email?: string}}
   */
  function validateAndActivate(key, spreadsheetId, userEmail, module) {
    if (!key || typeof key !== "string") {
      return { success: false, reason: "INVALID_KEY_FORMAT", message: "Formato de clave no válido." };
    }

    const cleanKey = key.trim().toUpperCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateSheet(ss);

    const lastRow = sheet.getLastRow();
    if (lastRow < 4) {
      return { success: false, reason: "NOT_FOUND", message: "La clave no figura en la base de datos de SERVEIX." };
    }

    // Leemos las claves existentes (Columna B = índice 2)
    const dataRange = sheet.getRange(4, 2, lastRow - 3, COLUMNS.length);
    const values = dataRange.getValues();

    for (let i = 0; i < values.length; i++) {
      const rowKey = String(values[i][0]).trim().toUpperCase();

      if (rowKey === cleanKey) {
        const rowModule = String(values[i][1]).trim().toUpperCase();
        const customerEmail = String(values[i][2]).trim();
        const customerCompany = String(values[i][3]).trim();
        const status = String(values[i][5]).trim().toUpperCase();
        const boundSheetId = String(values[i][6]).trim();
        const rowNum = 4 + i;

        // Comprobación de módulo si se especificó
        if (module && rowModule && rowModule !== module.toUpperCase().trim()) {
          return {
            success: false,
            reason: "MODULE_MISMATCH",
            message: `Esta clave pertenece al módulo ${rowModule}, no a ${module}.`
          };
        }

        if (status === "REVOCADA") {
          return {
            success: false,
            reason: "REVOKED",
            message: "Esta clave de licencia ha sido revocada por el administrador. Contacta con soporte@serveix.me."
          };
        }

        // Si ya está activa en otro documento distinto
        if (status === "ACTIVA" && boundSheetId && spreadsheetId && boundSheetId !== spreadsheetId) {
          return {
            success: false,
            reason: "BOUND_TO_ANOTHER_SHEET",
            message: "Esta licencia ya está vinculada a otro documento de Google Sheets. Contacta con soporte@serveix.me para transferirla."
          };
        }

        // Si está emitida o ya vinculada al mismo documento -> Activar / Confirmar
        const tz = (typeof Session !== "undefined" && Session.getScriptTimeZone()) || "GMT+1";
        const activationDate = (typeof Utilities !== "undefined")
          ? Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm")
          : new Date().toISOString();

        // Actualizar hoja maestra
        const statusRange = sheet.getRange(rowNum, 7);
        statusRange.setValue("ACTIVA");
        statusRange.setBackground("#dcfce7");
        statusRange.setFontColor("#166534");
        statusRange.setFontWeight("bold");

        if (spreadsheetId && !boundSheetId) {
          sheet.getRange(rowNum, 8).setValue(spreadsheetId);
        }
        if (!values[i][7]) {
          sheet.getRange(rowNum, 9).setValue(activationDate);
        }

        return {
          success: true,
          message: "Licencia verificada y activada con éxito de por vida.",
          key: cleanKey,
          module: rowModule,
          email: customerEmail,
          company: customerCompany
        };
      }
    }

    return {
      success: false,
      reason: "NOT_FOUND",
      message: "Clave no encontrada. Asegúrate de escribirla exactamente como te llegó por email."
    };
  }

  /**
   * Revoca una clave de licencia.
   *
   * @param {string} key
   * @param {string} [reason]
   * @return {boolean}
   */
  function revokeLicense(key, reason) {
    if (!key) return false;
    const cleanKey = key.trim().toUpperCase();
    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow < 4) return false;

    const values = sheet.getRange(4, 2, lastRow - 3, 1).getValues();
    for (let i = 0; i < values.length; i++) {
      if (String(values[i][0]).trim().toUpperCase() === cleanKey) {
        const rowNum = 4 + i;
        const revokeRange = sheet.getRange(rowNum, 7);
        revokeRange.setValue("REVOCADA");
        revokeRange.setBackground("#fee2e2");
        revokeRange.setFontColor("#991b1b");
        revokeRange.setFontWeight("bold");
        if (reason) {
          sheet.getRange(rowNum, 10).setValue("REVOCADA: " + reason);
        }
        return true;
      }
    }
    return false;
  }

  return Object.freeze({
    getOrCreateSheet,
    generateKey,
    issueLicense,
    validateAndActivate,
    revokeLicense
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.LicenseDatabase = LicenseDatabase;
}
