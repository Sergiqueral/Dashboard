/**
 * ============================================================================
 * 80_LicenseServer.js
 * Nivel: Servidor Maestro de Licencias (Serveix Control & Venta)
 * Responsabilidad: Emisión, almacenamiento, validación y revocación de licencias
 * del Módulo STEL Order.
 *
 * NOTA DE MODULARIDAD:
 * Este módulo es 100% independiente del motor del Dashboard. Puede residir en
 * este mismo archivo durante el MVP o extraerse a un Google Sheet exclusivo
 * de Control y Venta ("Serveix Master") sin romper ninguna otra parte del código.
 * ============================================================================
 */

const LicenseServer = (function () {

  const SHEET_NAME = "Licencias_Serveix";
  const COLUMNS = Object.freeze([
    "Clave_Licencia",
    "Email_Cliente",
    "Empresa_Cliente",
    "Fecha_Emision",
    "Estado",
    "ID_Spreadsheet",
    "Fecha_Activacion",
    "Notas"
  ]);

  /** Obtiene o crea con formato corporativo la hoja maestra de licencias. */
  function getOrCreateSheet_(ss) {
    const targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
    let sheet = targetSs.getSheetByName(SHEET_NAME);

    if (!sheet) {
      sheet = targetSs.insertSheet(SHEET_NAME);
      sheet.setTabColor("#0284c7");
      sheet.setHiddenGridlines(false);

      // Cabecera principal
      const titleRange = sheet.getRange("B2:I2");
      titleRange.merge();
      titleRange.setValue("🔐 PANEL MAESTRO DE CONTROL DE LICENCIAS · SERVEIX");
      titleRange.setBackground("#0f172a");
      titleRange.setFontColor("#ffffff");
      titleRange.setFontWeight("bold");
      titleRange.setFontSize(12);
      titleRange.setHorizontalAlignment("center");
      titleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(2, 40);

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

      // Ajuste de columnas
      sheet.setColumnWidth(1, 20);   // Margen A
      sheet.setColumnWidth(2, 210);  // Clave Licencia
      sheet.setColumnWidth(3, 210);  // Email Cliente
      sheet.setColumnWidth(4, 190);  // Empresa Cliente
      sheet.setColumnWidth(5, 130);  // Fecha Emisión
      sheet.setColumnWidth(6, 110);  // Estado
      sheet.setColumnWidth(7, 260);  // ID Spreadsheet
      sheet.setColumnWidth(8, 140);  // Fecha Activación
      sheet.setColumnWidth(9, 240);  // Notas
    }

    return sheet;
  }

  /**
   * Genera una clave criptográfica legible en formato STEL-XXXX-XXXX-XXXX.
   * Utiliza caracteres sin ambigüedad visual (evita 0, O, 1, I).
   */
  function generateKey_() {
    const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    function randomBlock(len) {
      let res = "";
      for (let i = 0; i < len; i++) {
        res += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return res;
    }
    return `STEL-${randomBlock(4)}-${randomBlock(4)}-${randomBlock(4)}`;
  }

  /**
   * Emite una nueva licencia y la registra en la hoja maestra.
   *
   * @param {string} email - Email del comprador.
   * @param {string} company - Nombre de la empresa o cliente.
   * @param {string} notes - Notas internas (pedido, método de pago, etc.).
   * @return {Object} Datos de la licencia emitida.
   */
  function issueLicense(email, company, notes) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateSheet_(ss);

    const key = generateKey_();
    const emissionDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+1", "yyyy-MM-dd HH:mm");

    const newRow = [
      key,
      (email || "").trim().toLowerCase(),
      (company || "").trim(),
      emissionDate,
      "EMITIDA",
      "", // ID_Spreadsheet inicial vacío
      "", // Fecha_Activacion inicial vacía
      notes || "Venta directa Serveix (10€)"
    ];

    const nextRow = Math.max(sheet.getLastRow() + 1, 4);
    const rowRange = sheet.getRange(nextRow, 2, 1, newRow.length);
    rowRange.setValues([newRow]);
    rowRange.setFontSize(9.5);
    rowRange.setVerticalAlignment("middle");
    sheet.setRowHeight(nextRow, 24);

    // Destacar la clave
    sheet.getRange(nextRow, 2).setFontWeight("bold").setFontColor("#0284c7");
    sheet.getRange(nextRow, 6).setBackground("#fef3c7").setFontColor("#92400e").setFontWeight("bold"); // EMITIDA en amarillo

    return {
      key,
      email,
      company,
      emissionDate,
      status: "EMITIDA"
    };
  }

  /**
   * Valida y activa una clave de licencia asociándola al Spreadsheet del cliente.
   *
   * @param {string} key - Clave a activar.
   * @param {string} spreadsheetId - ID del Spreadsheet del cliente.
   * @param {string} [userEmail] - Email del usuario que activa.
   * @return {{success: boolean, message: string, reason?: string}}
   */
  function validateAndActivate(key, spreadsheetId, userEmail) {
    if (!key || typeof key !== "string") {
      return { success: false, reason: "INVALID_KEY_FORMAT", message: "Formato de clave no válido." };
    }

    const cleanKey = key.trim().toUpperCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateSheet_(ss);

    const lastRow = sheet.getLastRow();
    if (lastRow < 4) {
      return { success: false, reason: "NOT_FOUND", message: "La clave no figura en la base de datos de Serveix." };
    }

    // Leemos las claves existentes (Columna B = índice 2)
    const dataRange = sheet.getRange(4, 2, lastRow - 3, COLUMNS.length);
    const values = dataRange.getValues();

    for (let i = 0; i < values.length; i++) {
      const rowKey = String(values[i][0]).trim().toUpperCase();

      if (rowKey === cleanKey) {
        const status = String(values[i][4]).trim().toUpperCase();
        const boundSheetId = String(values[i][5]).trim();
        const rowNum = 4 + i;

        if (status === "REVOCADA") {
          return {
            success: false,
            reason: "REVOKED",
            message: "Esta clave de licencia ha sido revocada. Contacta con info@serveix.me."
          };
        }

        // Si ya está activa en otro documento distinto
        if (status === "ACTIVA" && boundSheetId && spreadsheetId && boundSheetId !== spreadsheetId) {
          return {
            success: false,
            reason: "BOUND_TO_ANOTHER_SHEET",
            message: "Esta licencia ya está vinculada a otro documento de Google Sheets. Contacta con soporte para transferirla."
          };
        }

        // Si está emitida o ya vinculada al mismo documento -> Activar / Confirmar
        const activationDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT+1", "yyyy-MM-dd HH:mm");

        // Actualizar hoja maestra
        sheet.getRange(rowNum, 6).setValue("ACTIVA").setBackground("#dcfce7").setFontColor("#166534").setFontWeight("bold");
        if (spreadsheetId && !boundSheetId) {
          sheet.getRange(rowNum, 7).setValue(spreadsheetId);
        }
        if (!values[i][6]) {
          sheet.getRange(rowNum, 8).setValue(activationDate);
        }

        return {
          success: true,
          message: "Licencia oficial verificada y activada con éxito de por vida.",
          key: cleanKey,
          email: values[i][1],
          company: values[i][2]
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
   * Controlador de peticiones HTTP para cuando este archivo se publique como Web App.
   * Permite que hojas clientes remotas validen la clave por internet.
   */
  function handleHttpRequest(e) {
    try {
      const params = (e && e.parameter) || {};
      const action = params.action || "activate";
      const key = params.key || params.licenseKey;
      const sheetId = params.sheetId || params.spreadsheetId;
      const email = params.email;

      if (action === "activate" || action === "validate") {
        const result = validateAndActivate(key, sheetId, email);
        return ContentService.createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(JSON.stringify({ success: false, message: "Acción no reconocida." }))
        .setMimeType(ContentService.MimeType.JSON);
    } catch (err) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  /**
   * UI de Administrador para emitir una licencia fácilmente desde Google Sheets.
   */
  function uiAdminIssueLicense() {
    const ui = SpreadsheetApp.getUi();
    const emailResp = ui.prompt("🔑 Emitir Licencia STEL Order", "Introduce el email del cliente comprador:", ui.ButtonSet.OK_CANCEL);
    if (emailResp.getSelectedButton() !== ui.Button.OK) return;

    const email = emailResp.getResponseText().trim();
    if (!email) {
      ui.alert("El email es obligatorio.");
      return;
    }

    const companyResp = ui.prompt("🔑 Emitir Licencia STEL Order", "Nombre de la empresa o cliente (opcional):", ui.ButtonSet.OK_CANCEL);
    const company = companyResp.getSelectedButton() === ui.Button.OK ? companyResp.getResponseText().trim() : "";

    const license = issueLicense(email, company, "Emitida desde menú Serveix Control");

    const mensaje =
      "🎉 ¡LICENCIA GENERADA CON ÉXITO!\n" +
      "--------------------------------------------------\n" +
      "• Clave: " + license.key + "\n" +
      "• Cliente: " + license.email + "\n" +
      "• Fecha: " + license.emissionDate + "\n\n" +
      "Copia esta clave y envíasela al cliente para que la introduzca en su Dashboard.";

    ui.alert("Licencia Emitida", mensaje, ui.ButtonSet.OK);
  }

  function uiAdminOpenLicensesSheet() {
    const sheet = getOrCreateSheet_();
    SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(sheet);
  }

  return Object.freeze({
    issueLicense,
    validateAndActivate,
    handleHttpRequest,
    uiAdminIssueLicense,
    uiAdminOpenLicensesSheet,
    isServerModule: true
  });

})();

// ============================================================================
// PUENTES GLOBALES PARA APPS SCRIPT WEB APP
// ============================================================================

/** Endpoint GET para validación de licencias remotas vía Web App. */
function doGet(e) {
  if (typeof LicenseServer !== "undefined") {
    return LicenseServer.handleHttpRequest(e);
  }
  return ContentService.createTextOutput(JSON.stringify({ success: false, message: "LicenseServer no disponible." }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Endpoint POST para validación de licencias remotas vía Web App. */
function doPost(e) {
  if (typeof LicenseServer !== "undefined") {
    return LicenseServer.handleHttpRequest(e);
  }
  return ContentService.createTextOutput(JSON.stringify({ success: false, message: "LicenseServer no disponible." }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Delegados de menú del Administrador */
function uiAdminIssueLicense() {
  return LicenseServer.uiAdminIssueLicense();
}
function uiAdminOpenLicensesSheet() {
  return LicenseServer.uiAdminOpenLicensesSheet();
}

