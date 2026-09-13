/**
 * ============================================================================
 * 11_BillboardPublisher.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Servidor de Anuncios y Ofertas (Ad Billboard Publisher / Compatible con Firebase)
 * Responsabilidad: Gestionar y publicar en tiempo real la colección 'anuncios'
 * con cabecera única en Fila 1, IDs únicos no incrementales (UUID v4) y mapeo DTO.
 * ============================================================================
 */

const BillboardPublisher = (function () {

  const SHEET_NAME = (typeof ServerConfig !== "undefined" && ServerConfig.sheets && ServerConfig.sheets.billboard)
    ? ServerConfig.sheets.billboard
    : "Anuncios";

  // Esquema normalizado compatible con Firestore
  const COLUMNS = Object.freeze([
    "id",
    "module_id",
    "is_active",
    "name",
    "symbol",
    "brand_color",
    "claim",
    "price",
    "price_type",
    "buy_url",
    "rating",
    "partner_badge",
    "pitch",
    "disclaimer",
    "created_at",
    "updated_at"
  ]);

  const DEFAULT_CATALOG = Object.freeze([
    {
      id: "ad_b89e3a7c-4f12-4e9b-a018-87c6b541d012",
      moduleId: "STEL_ORDER",
      isActive: true,
      name: "STEL Order",
      symbol: "🦍",
      brandColor: "#FD6C00",
      claim: "Haz tu negocio y tu vida más fácil",
      price: "10 €",
      priceType: "Licencia comercial de SERVEIX (Pago único con actualizaciones)",
      buyUrl: "https://www.serveix.me",
      rating: "4,9/5 (+3.000 reseñas)",
      partnerBadge: "Solution Partner de STEL Order",
      pitch: "Sincroniza en tiempo real facturas emitidas, recibos de cobro, compras, gastos y vencimientos de tesorería directamente con tu Dashboard Financiero.",
      disclaimer: "Aviso legal: Desarrollo independiente de SERVEIX (Solution Partner de STEL Order). No es un producto oficial de STEL Order ni cuenta con su soporte directo. STEL Order no se responsabiliza del mantenimiento ni de los datos en esta plantilla. Soporte técnico ofrecido por SERVEIX.",
      createdAt: "2026-09-13T10:00:00.000Z",
      updatedAt: "2026-09-13T10:00:00.000Z"
    }
  ]);

  /**
   * Genera un identificador universal único (UUID v4) no incremental.
   *
   * @return {string}
   */
  function generateUuid() {
    if (typeof Utilities !== "undefined" && typeof Utilities.getUuid === "function") {
      return Utilities.getUuid();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /**
   * Mapea una fila plana a objeto Entidad (DTO).
   *
   * @param {Array} row
   * @return {Object}
   */
  function rowToEntity(row) {
    if (!row || !Array.isArray(row)) return null;
    const rawActive = String(row[2]).trim().toUpperCase();
    const isActive = rawActive === "SI" || rawActive === "TRUE" || row[2] === true;

    return {
      id: String(row[0] || "").trim(),
      moduleId: String(row[1] || "").trim().toUpperCase(),
      isActive: isActive,
      name: String(row[3] || "").trim(),
      symbol: String(row[4] || "").trim(),
      brandColor: String(row[5] || "").trim(),
      claim: String(row[6] || "").trim(),
      price: String(row[7] || "").trim(),
      priceType: String(row[8] || "").trim(),
      buyUrl: String(row[9] || "").trim(),
      rating: String(row[10] || "").trim(),
      partnerBadge: String(row[11] || "").trim(),
      pitch: String(row[12] || "").trim(),
      disclaimer: String(row[13] || "").trim(),
      createdAt: row[14] ? String(row[14]).trim() : null,
      updatedAt: row[15] ? String(row[15]).trim() : null
    };
  }

  /**
   * Mapea un objeto Entidad (DTO) a fila plana de Google Sheets.
   *
   * @param {Object} entity
   * @return {Array}
   */
  function entityToRow(entity) {
    return [
      entity.id || generateUuid(),
      (entity.moduleId || "").toUpperCase().trim(),
      entity.isActive ? "SI" : "NO",
      entity.name || "",
      entity.symbol || "📦",
      entity.brandColor || "#0284c7",
      entity.claim || "",
      entity.price || "10 €",
      entity.priceType || "Pago único",
      entity.buyUrl || "https://www.serveix.me",
      entity.rating || "5,0/5 ⭐",
      entity.partnerBadge || "SERVEIX Partner",
      entity.pitch || "",
      entity.disclaimer || "",
      entity.createdAt || new Date().toISOString(),
      entity.updatedAt || new Date().toISOString()
    ];
  }

  const PROPERTY_SHEET_ID = "SERVEIX_BILLBOARD_SHEET_ID";

  /**
   * Resuelve la hoja de anuncios por su ID numérico permanente (gid) o por nombre por defecto.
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

    // 2. Si no hay ID registrado o la hoja se borró, buscar por nombre por defecto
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
   * Obtiene o crea la hoja de Anuncios asegurando resolución por ID numérico inmutable
   * y cabecera única en Fila 1 congelada.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} [ss]
   * @return {GoogleAppsScript.Spreadsheet.Sheet}
   */
  function getOrCreateSheet(ss) {
    const targetSs = resolveTargetSpreadsheet_(ss);
    if (!targetSs) {
      throw new Error("No se pudo conectar con la Hoja de Cálculo Maestra de Anuncios.");
    }
    let sheet = resolveSheetByIdOrName_(targetSs, PROPERTY_SHEET_ID, SHEET_NAME);

    if (!sheet) {
      sheet = targetSs.insertSheet(SHEET_NAME);
      sheet.setTabColor("#f59e0b");
      sheet.setHiddenGridlines(false);
      initializeSheetHeaders_(sheet);
      populateDefaultBillboard(sheet);
      persistSheetId_(PROPERTY_SHEET_ID, sheet.getSheetId());
    } else {
      const firstCell = sheet.getRange(1, 1).getValue();
      if (firstCell !== "id") {
        initializeSheetHeaders_(sheet);
      }
      persistSheetId_(PROPERTY_SHEET_ID, sheet.getSheetId());
    }

    return sheet;
  }

  /**
   * Inicializa la Fila 1 como cabecera única congelada.
   */
  function initializeSheetHeaders_(sheet) {
    sheet.setFrozenRows(0);
    sheet.setFrozenColumns(0);

    const headerRange = sheet.getRange(1, 1, 1, COLUMNS.length);
    headerRange.setValues([COLUMNS]);
    headerRange.setBackground("#78350f"); // Ámbar oscuro
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    headerRange.setFontSize(9.5);
    headerRange.setVerticalAlignment("middle");
    headerRange.setHorizontalAlignment("center");
    sheet.setRowHeight(1, 36);

    // Congelar Fila 1 y Columnas A-B (ID y Módulo)
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(2);

    // Anchos de columna
    sheet.setColumnWidth(1, 280); // id (UUID v4)
    sheet.setColumnWidth(2, 130); // module_id
    sheet.setColumnWidth(3, 80);  // is_active
    sheet.setColumnWidth(4, 140); // name
    sheet.setColumnWidth(5, 70);  // symbol
    sheet.setColumnWidth(6, 110); // brand_color
    sheet.setColumnWidth(7, 220); // claim
    sheet.setColumnWidth(8, 90);  // price
    sheet.setColumnWidth(9, 230); // price_type
    sheet.setColumnWidth(10, 200); // buy_url
    sheet.setColumnWidth(11, 160); // rating
    sheet.setColumnWidth(12, 200); // partner_badge
    sheet.setColumnWidth(13, 260); // pitch
    sheet.setColumnWidth(14, 280); // disclaimer
    sheet.setColumnWidth(15, 170); // created_at
    sheet.setColumnWidth(16, 170); // updated_at
  }

  /**
   * Puebla la hoja con el catálogo por defecto si está vacía.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} [sheet]
   */
  function populateDefaultBillboard(sheet) {
    const targetSheet = sheet || getOrCreateSheet();
    if (targetSheet.getLastRow() >= 2) return; // Ya contiene registros de datos

    DEFAULT_CATALOG.forEach((item, idx) => {
      const rowNum = 2 + idx;
      const rowValues = entityToRow(item);

      const range = targetSheet.getRange(rowNum, 1, 1, rowValues.length);
      range.setValues([rowValues]);
      range.setFontSize(9);
      range.setVerticalAlignment("middle");
      targetSheet.setRowHeight(rowNum, 26);

      // Formato visual
      targetSheet.getRange(rowNum, 1).setFontFamily("monospace").setFontColor("#64748b");
      targetSheet.getRange(rowNum, 3).setBackground("#dcfce7").setFontColor("#166534").setFontWeight("bold");
    });
  }

  /**
   * Lee la hoja de anuncios y devuelve la lista de anuncios activos como array de objetos JSON para los clientes.
   * Si la hoja no está disponible o falla, devuelve el catálogo de contingencia transformado.
   *
   * @return {Array<Object>}
   */
  function getBillboardCatalog() {
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!ss) return transformToClientCatalog_(DEFAULT_CATALOG);

      const sheet = getOrCreateSheet(ss);
      if (!sheet || sheet.getLastRow() < 2) {
        return transformToClientCatalog_(DEFAULT_CATALOG);
      }

      const numRows = sheet.getLastRow() - 1;
      const values = sheet.getRange(2, 1, numRows, COLUMNS.length).getValues();

      const entities = values.map(rowToEntity).filter(Boolean);
      const activeEntities = entities.filter(e => e.isActive);

      if (activeEntities.length > 0) {
        return transformToClientCatalog_(activeEntities);
      }

      return transformToClientCatalog_(DEFAULT_CATALOG);
    } catch (err) {
      console.warn("Fallo al leer anuncios desde la hoja, utilizando fallback:", err);
      return transformToClientCatalog_(DEFAULT_CATALOG);
    }
  }

  /**
   * Transforma entidades internas en el formato consumible por los Dashboards clientes.
   *
   * @param {Array<Object>} entities
   * @return {Array<Object>}
   */
  function transformToClientCatalog_(entities) {
    return entities.map(item => ({
      id: item.moduleId || item.id,
      recordId: item.id,
      name: item.name,
      symbol: item.symbol,
      brandColor: item.brandColor,
      claim: item.claim,
      price: item.price,
      priceType: item.priceType,
      buyUrl: item.buyUrl,
      rating: item.rating,
      partnerBadge: item.partnerBadge,
      pitch: item.pitch,
      legalDisclaimer: {
        summary: item.disclaimer,
        fullText: item.disclaimer
      }
    }));
  }

  return Object.freeze({
    getOrCreateSheet,
    populateDefaultBillboard,
    getBillboardCatalog,
    rowToEntity,
    entityToRow,
    generateUuid,
    DEFAULT_CATALOG,
    COLUMNS
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.BillboardPublisher = BillboardPublisher;
}
