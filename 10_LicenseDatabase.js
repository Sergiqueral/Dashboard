/**
 * ============================================================================
 * 10_LicenseDatabase.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Base de Datos de Licencias (Repositorio / Compatible con Firebase)
 * Responsabilidad: Creación y gestión de la colección 'licencias' con cabecera
 * única fijada en Fila 1, IDs únicos no incrementales (UUID v4) y mapeo a DTOs.
 * ============================================================================
 */

const LicenseDatabase = (function () {

  const SHEET_NAME = (typeof ServerConfig !== "undefined" && ServerConfig.sheets && ServerConfig.sheets.licenses)
    ? ServerConfig.sheets.licenses
    : "Licencias";

  // Esquema de atributos normalizados (1:1 con colección NoSQL / Firestore)
  const COLUMNS = Object.freeze([
    "id",
    "license_key",
    "module_id",
    "customer_email",
    "customer_company",
    "status",
    "spreadsheet_id",
    "activated_at",
    "created_at",
    "updated_at",
    "notes"
  ]);

  /**
   * Genera un identificador universal único (UUID v4) no incremental.
   * Utiliza Utilities.getUuid() de Apps Script o un fallback RFC 4122.
   *
   * @return {string}
   */
  function generateUuid() {
    if (typeof Utilities !== "undefined" && typeof Utilities.getUuid === "function") {
      return Utilities.getUuid();
    }
    // Fallback RFC 4122 v4
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /**
   * Genera una clave criptográfica legible para el comprador (ej. STEL-XXXX-XXXX-XXXX).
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
   * Transforma una fila plana de Google Sheets en un objeto Entidad (DTO).
   *
   * @param {Array} row
   * @return {Object}
   */
  function rowToEntity(row) {
    if (!row || !Array.isArray(row)) return null;
    return {
      id: String(row[0] || "").trim(),
      licenseKey: String(row[1] || "").trim().toUpperCase(),
      moduleId: String(row[2] || "").trim().toUpperCase(),
      customerEmail: String(row[3] || "").trim().toLowerCase(),
      customerCompany: String(row[4] || "").trim(),
      status: String(row[5] || "").trim().toUpperCase(),
      spreadsheetId: String(row[6] || "").trim(),
      activatedAt: row[7] ? String(row[7]).trim() : null,
      createdAt: row[8] ? String(row[8]).trim() : null,
      updatedAt: row[9] ? String(row[9]).trim() : null,
      notes: String(row[10] || "").trim()
    };
  }

  /**
   * Transforma un objeto Entidad (DTO) en una fila para Google Sheets.
   *
   * @param {Object} entity
   * @return {Array}
   */
  function entityToRow(entity) {
    return [
      entity.id || generateUuid(),
      (entity.licenseKey || "").toUpperCase().trim(),
      (entity.moduleId || "STEL_ORDER").toUpperCase().trim(),
      (entity.customerEmail || "").toLowerCase().trim(),
      (entity.customerCompany || "").trim(),
      (entity.status || "EMITIDA").toUpperCase().trim(),
      entity.spreadsheetId || "",
      entity.activatedAt || "",
      entity.createdAt || new Date().toISOString(),
      entity.updatedAt || new Date().toISOString(),
      entity.notes || ""
    ];
  }

  const PROPERTY_SHEET_ID = "SERVEIX_LICENSES_SHEET_ID";

  /**
   * Resuelve la hoja de cálculo por su ID numérico permanente (gid) o por nombre por defecto.
   * Si el usuario renombra la pestaña, el ID se mantiene inmutable y el sistema nunca pierde la hoja.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} targetSs
   * @param {string} propertyKey
   * @param {string} defaultName
   * @return {GoogleAppsScript.Spreadsheet.Sheet|null}
   */
  function resolveSheetByIdOrName_(targetSs, propertyKey, defaultName) {
    if (!targetSs) return null;
    let savedId = null;
    try {
      if (typeof PropertiesService !== "undefined" && PropertiesService.getScriptProperties) {
        savedId = PropertiesService.getScriptProperties().getProperty(propertyKey);
      }
    } catch (e) {
      // Ignorar en entornos sin PropertiesService
    }

    const allSheets = targetSs.getSheets();

    // 1. Intentar resolver por ID numérico permanente (inmune a cambios de nombre de la pestaña)
    if (savedId !== null && savedId !== "") {
      const targetId = Number(savedId);
      const foundById = allSheets.find(s => s.getSheetId() === targetId);
      if (foundById) {
        return foundById;
      }
    }

    // 2. Intentar resolver por el GID maestro configurado en ServerConfig
    if (typeof ServerConfig !== "undefined" && ServerConfig.masterLicensesGid) {
      const foundByGid = allSheets.find(s => s.getSheetId() === Number(ServerConfig.masterLicensesGid));
      if (foundByGid) {
        persistSheetId_(propertyKey, foundByGid.getSheetId());
        return foundByGid;
      }
    }

    // 3. Si no hay ID registrado o la hoja se borró, buscar por nombre por defecto
    const foundByName = targetSs.getSheetByName(defaultName);
    if (foundByName) {
      persistSheetId_(propertyKey, foundByName.getSheetId());
      return foundByName;
    }

    return null;
  }

  /**
   * Guarda el ID numérico de la hoja en las propiedades permanentes del script.
   */
  function persistSheetId_(propertyKey, sheetId) {
    try {
      if (typeof PropertiesService !== "undefined" && PropertiesService.getScriptProperties) {
        PropertiesService.getScriptProperties().setProperty(propertyKey, String(sheetId));
      }
    } catch (e) {
      // Ignorar errores en mocks
    }
  }

  /**
   * Resuelve el libro de cálculo destino: el pasado por argumento, el activo si existe,
   * o el libro maestro de Sergio mediante su ID permanente configurado en ServerConfig.
   */
  function resolveTargetSpreadsheet_(ss) {
    if (ss) return ss;
    try {
      if (typeof SpreadsheetApp !== "undefined" && SpreadsheetApp.getActiveSpreadsheet) {
        const active = SpreadsheetApp.getActiveSpreadsheet();
        if (active) return active;
      }
    } catch (_) { }

    const id = (typeof ServerConfig !== "undefined" && ServerConfig.masterSpreadsheetId)
      ? ServerConfig.masterSpreadsheetId
      : "1S49DVSuqQLbruX3ayjJ4KaF1XmE_1-gGHvZOsq5jsGU";

    try {
      if (typeof SpreadsheetApp !== "undefined" && SpreadsheetApp.openById) {
        return SpreadsheetApp.openById(id);
      }
    } catch (err) {
      console.error("Error al abrir Spreadsheet maestro por ID:", err);
    }
    return null;
  }

  /**
   * Obtiene o crea la hoja de Licencias asegurando resolución por ID numérico inmutable
   * y cabecera única en Fila 1 congelada.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} [ss]
   * @return {GoogleAppsScript.Spreadsheet.Sheet}
   */
  function getOrCreateSheet(ss) {
    const targetSs = resolveTargetSpreadsheet_(ss);
    if (!targetSs) {
      throw new Error("No se pudo conectar con la Hoja de Cálculo Maestra de Licencias.");
    }
    let sheet = resolveSheetByIdOrName_(targetSs, PROPERTY_SHEET_ID, SHEET_NAME);

    if (!sheet) {
      sheet = targetSs.insertSheet(SHEET_NAME);
      sheet.setTabColor("#0284c7");
      sheet.setHiddenGridlines(false);
      initializeSheetHeaders_(sheet);
      persistSheetId_(PROPERTY_SHEET_ID, sheet.getSheetId());
    } else {
      // Si la hoja ya existe, comprobar si la cabecera ya está en fila 1
      const firstCell = sheet.getRange(1, 1).getValue();
      if (firstCell !== "id") {
        initializeSheetHeaders_(sheet);
      }
      persistSheetId_(PROPERTY_SHEET_ID, sheet.getSheetId());
    }

    return sheet;
  }

  /**
   * Aplica la cabecera fija única en la Fila 1 y congela filas y columnas.
   */
  function initializeSheetHeaders_(sheet) {
    sheet.setFrozenRows(0);
    sheet.setFrozenColumns(0);

    // Cabecera única en Fila 1
    const headerRange = sheet.getRange(1, 1, 1, COLUMNS.length);
    headerRange.setValues([COLUMNS]);
    headerRange.setBackground("#0f172a");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    headerRange.setFontSize(9.5);
    headerRange.setVerticalAlignment("middle");
    headerRange.setHorizontalAlignment("center");
    sheet.setRowHeight(1, 36);

    // Congelar Fila 1 (Cabecera fija no móvil) y Columnas A-B (ID y Clave)
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(2);

    // Ancho optimizado por columna
    sheet.setColumnWidth(1, 280); // id (UUID v4)
    sheet.setColumnWidth(2, 190); // license_key
    sheet.setColumnWidth(3, 130); // module_id
    sheet.setColumnWidth(4, 220); // customer_email
    sheet.setColumnWidth(5, 200); // customer_company
    sheet.setColumnWidth(6, 110); // status
    sheet.setColumnWidth(7, 260); // spreadsheet_id
    sheet.setColumnWidth(8, 170); // activated_at
    sheet.setColumnWidth(9, 170); // created_at
    sheet.setColumnWidth(10, 170); // updated_at
    sheet.setColumnWidth(11, 240); // notes
  }

  /**
   * Emite una nueva licencia comercial y la registra en la base de datos.
   *
   * @param {string} email
   * @param {string} company
   * @param {string} [module="STEL_ORDER"]
   * @param {string} [notes]
   * @return {Object} Objeto Entidad emitido.
   */
  function issueLicense(email, company, module, notes) {
    const sheet = getOrCreateSheet();
    const targetModule = (module || "STEL_ORDER").toUpperCase().trim();
    const prefix = targetModule === "STEL_ORDER" ? "STEL" : targetModule.substring(0, 4);

    const nowIso = new Date().toISOString();
    const entity = {
      id: generateUuid(),
      licenseKey: generateKey(prefix),
      moduleId: targetModule,
      customerEmail: (email || "").trim().toLowerCase(),
      customerCompany: (company || "").trim(),
      status: "EMITIDA",
      spreadsheetId: "",
      activatedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      notes: notes || "Venta SERVEIX"
    };

    // Alias para compatibilidad con código existente
    entity.key = entity.licenseKey;
    entity.module = entity.moduleId;
    entity.email = entity.customerEmail;
    entity.company = entity.customerCompany;
    entity.emissionDate = entity.createdAt;

    const rowValues = entityToRow(entity);
    const nextRow = Math.max(sheet.getLastRow() + 1, 2);

    const rowRange = sheet.getRange(nextRow, 1, 1, rowValues.length);
    rowRange.setValues([rowValues]);
    rowRange.setFontSize(9);
    rowRange.setVerticalAlignment("middle");
    sheet.setRowHeight(nextRow, 26);

    // Formato visual de celdas clave
    sheet.getRange(nextRow, 1).setFontFamily("monospace").setFontColor("#64748b"); // UUID
    sheet.getRange(nextRow, 2).setFontWeight("bold").setFontColor("#0284c7");      // Clave en azul
    sheet.getRange(nextRow, 6).setBackground("#fef3c7").setFontColor("#92400e").setFontWeight("bold"); // EMITIDA en amarillo

    return entity;
  }

  /**
   * Valida y activa una clave de licencia asociándola al Spreadsheet ID del cliente.
   *
   * @param {string} key
   * @param {string} spreadsheetId
   * @param {string} [userEmail]
   * @param {string} [module]
   * @return {{success: boolean, message: string, reason?: string, entity?: Object, key?: string, module?: string, email?: string, company?: string}}
   */
  function validateAndActivate(key, spreadsheetId, userEmail, module) {
    if (!key || typeof key !== "string") {
      return { success: false, reason: "INVALID_KEY_FORMAT", message: "Formato de clave no válido." };
    }

    const cleanKey = key.trim().toUpperCase();

    // Atajo de pruebas / desarrollo para entornos de testing
    if (cleanKey === "STEL-0000-0000-0000") {
      return {
        success: true,
        message: "Licencia de prueba autorizada para desarrollo y testing.",
        key: cleanKey,
        module: (module || "STEL_ORDER").toUpperCase().trim(),
        email: (userEmail || "test@serveix.me").toLowerCase().trim(),
        company: "Entorno de Pruebas SERVEIX"
      };
    }

    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      return { success: false, reason: "NOT_FOUND", message: "La clave no figura en la base de datos de SERVEIX." };
    }

    // Leemos los registros desde la Fila 2
    const dataRange = sheet.getRange(2, 1, lastRow - 1, COLUMNS.length);
    const rows = dataRange.getValues();

    for (let i = 0; i < rows.length; i++) {
      const entity = rowToEntity(rows[i]);

      if (entity.licenseKey === cleanKey) {
        const rowNum = 2 + i;

        // Comprobación de módulo
        if (module && entity.moduleId && entity.moduleId !== module.toUpperCase().trim()) {
          return {
            success: false,
            reason: "MODULE_MISMATCH",
            message: `Esta clave pertenece al módulo ${entity.moduleId}, no a ${module}.`
          };
        }

        if (entity.status === "REVOCADA") {
          return {
            success: false,
            reason: "REVOKED",
            message: "Esta clave de licencia ha sido revocada por el administrador. Contacta con soporte@serveix.me."
          };
        }

        // Si ya está activa en otro documento
        if (entity.status === "ACTIVA" && entity.spreadsheetId && spreadsheetId && entity.spreadsheetId !== spreadsheetId) {
          return {
            success: false,
            reason: "BOUND_TO_ANOTHER_SHEET",
            message: "Esta licencia ya está vinculada a otro documento de Google Sheets. Contacta con soporte@serveix.me para transferirla."
          };
        }

        // Activar o confirmar activación
        const nowIso = new Date().toISOString();
        entity.status = "ACTIVA";
        if (spreadsheetId && !entity.spreadsheetId) {
          entity.spreadsheetId = spreadsheetId;
        }
        if (!entity.activatedAt) {
          entity.activatedAt = nowIso;
        }
        entity.updatedAt = nowIso;

        // Actualizar fila en hoja maestra
        const updatedRow = entityToRow(entity);
        sheet.getRange(rowNum, 1, 1, updatedRow.length).setValues([updatedRow]);

        // Formato ACTIVA en verde
        const statusRange = sheet.getRange(rowNum, 6);
        statusRange.setBackground("#dcfce7");
        statusRange.setFontColor("#166534");
        statusRange.setFontWeight("bold");

        return {
          success: true,
          message: "Licencia verificada y activada con éxito de por vida.",
          key: entity.licenseKey,
          module: entity.moduleId,
          email: entity.customerEmail,
          company: entity.customerCompany,
          entity: entity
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
   * Revoca una clave de licencia y actualiza timestamps.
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
    if (lastRow < 2) return false;

    const rows = sheet.getRange(2, 1, lastRow - 1, COLUMNS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      const entity = rowToEntity(rows[i]);
      if (entity.licenseKey === cleanKey) {
        const rowNum = 2 + i;
        entity.status = "REVOCADA";
        entity.updatedAt = new Date().toISOString();
        if (reason) {
          entity.notes = (entity.notes ? entity.notes + " | " : "") + "REVOCADA: " + reason;
        }

        const updatedRow = entityToRow(entity);
        sheet.getRange(rowNum, 1, 1, updatedRow.length).setValues([updatedRow]);

        const statusRange = sheet.getRange(rowNum, 6);
        statusRange.setBackground("#fee2e2");
        statusRange.setFontColor("#991b1b");
        statusRange.setFontWeight("bold");
        return true;
      }
    }
    return false;
  }

  /**
   * Busca un registro por su identificador UUID.
   *
   * @param {string} id
   * @return {Object|null}
   */
  function findById(id) {
    if (!id) return null;
    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return null;

    const rows = sheet.getRange(2, 1, lastRow - 1, COLUMNS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      const entity = rowToEntity(rows[i]);
      if (entity.id === id) return entity;
    }
    return null;
  }

  /**
   * Lista todas las licencias de la base de datos como entidades tipadas.
   *
   * @return {Array<Object>}
   */
  function listAll() {
    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];

    const rows = sheet.getRange(2, 1, lastRow - 1, COLUMNS.length).getValues();
    return rows.map(rowToEntity).filter(Boolean);
  }

  return Object.freeze({
    getOrCreateSheet,
    generateUuid,
    generateKey,
    rowToEntity,
    entityToRow,
    issueLicense,
    validateAndActivate,
    revokeLicense,
    findById,
    listAll,
    COLUMNS
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.LicenseDatabase = LicenseDatabase;
}
