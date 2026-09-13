/**
 * ============================================================================
 * 11_BillboardPublisher.js
 * Proyecto: SERVEIX Master Control & License Server
 * Nivel: Servidor de Anuncios y Ofertas (Ad Billboard Publisher)
 * Responsabilidad: Gestionar y publicar en tiempo real el catálogo de anuncios,
 * precios y ofertas comerciales de conectores para los Dashboards clientes.
 * ============================================================================
 */

const BillboardPublisher = (function () {

  const SHEET_NAME = (typeof ServerConfig !== "undefined" && ServerConfig.sheets && ServerConfig.sheets.billboard)
    ? ServerConfig.sheets.billboard
    : "Anuncios_Serveix";

  const COLUMNS = Object.freeze([
    "ID_Modulo",
    "Activo",
    "Nombre",
    "Icono",
    "Color_Marca",
    "Eslogan",
    "Precio",
    "Tipo_Precio",
    "URL_Compra",
    "Valoracion",
    "Badge_Partner",
    "Pitch",
    "Deslinde_Legal"
  ]);

  const DEFAULT_CATALOG = Object.freeze([
    {
      id: "STEL_ORDER",
      active: true,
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
      disclaimer: "Aviso legal: Desarrollo independiente de SERVEIX (Solution Partner de STEL Order). No es un producto oficial de STEL Order ni cuenta con su soporte directo. STEL Order no se responsabiliza del mantenimiento ni de los datos en esta plantilla. Soporte técnico ofrecido por SERVEIX."
    }
  ]);

  /**
   * Obtiene o crea la hoja de anuncios de SERVEIX.
   *
   * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} [ss]
   * @return {GoogleAppsScript.Spreadsheet.Sheet}
   */
  function getOrCreateSheet(ss) {
    const targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
    let sheet = targetSs.getSheetByName(SHEET_NAME);

    if (!sheet) {
      sheet = targetSs.insertSheet(SHEET_NAME);
      sheet.setTabColor("#f59e0b");
      sheet.setHiddenGridlines(false);

      // Cabecera corporativa
      const titleRange = sheet.getRange("B2:N2");
      titleRange.merge();
      titleRange.setValue("📢 VALLA PUBLICITARIA Y CATÁLOGO DE CONECTORES · SERVEIX");
      titleRange.setBackground("#78350f");
      titleRange.setFontColor("#ffffff");
      titleRange.setFontWeight("bold");
      titleRange.setFontSize(12);
      titleRange.setHorizontalAlignment("center");
      titleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(2, 42);

      // Cabeceras de columnas
      const headerRange = sheet.getRange(3, 2, 1, COLUMNS.length);
      headerRange.setValues([COLUMNS]);
      headerRange.setBackground("#fef3c7");
      headerRange.setFontColor("#92400e");
      headerRange.setFontWeight("bold");
      headerRange.setFontSize(9.5);
      headerRange.setVerticalAlignment("middle");
      sheet.setRowHeight(3, 28);
      headerRange.setBorder(true, true, true, true, true, true, "#fde68a", SpreadsheetApp.BorderStyle.SOLID);

      // Anchos de columnas
      sheet.setColumnWidth(1, 20);   // Margen A
      sheet.setColumnWidth(2, 140);  // ID_Modulo
      sheet.setColumnWidth(3, 80);   // Activo
      sheet.setColumnWidth(4, 130);  // Nombre
      sheet.setColumnWidth(5, 70);   // Icono
      sheet.setColumnWidth(6, 110);  // Color_Marca
      sheet.setColumnWidth(7, 220);  // Eslogan
      sheet.setColumnWidth(8, 90);   // Precio
      sheet.setColumnWidth(9, 230);  // Tipo_Precio
      sheet.setColumnWidth(10, 200); // URL_Compra
      sheet.setColumnWidth(11, 160); // Valoracion
      sheet.setColumnWidth(12, 200); // Badge_Partner
      sheet.setColumnWidth(13, 260); // Pitch
      sheet.setColumnWidth(14, 280); // Deslinde_Legal

      populateDefaultBillboard(sheet);
    }

    return sheet;
  }

  /**
   * Inserta los anuncios por defecto en la hoja.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
   */
  function populateDefaultBillboard(sheet) {
    const targetSheet = sheet || getOrCreateSheet();
    if (targetSheet.getLastRow() >= 4) return; // Ya contiene filas

    DEFAULT_CATALOG.forEach((item, idx) => {
      const rowNum = 4 + idx;
      const rowValues = [
        item.id,
        item.active ? "SI" : "NO",
        item.name,
        item.symbol,
        item.brandColor,
        item.claim,
        item.price,
        item.priceType,
        item.buyUrl,
        item.rating,
        item.partnerBadge,
        item.pitch,
        item.disclaimer
      ];

      const range = targetSheet.getRange(rowNum, 2, 1, rowValues.length);
      range.setValues([rowValues]);
      range.setFontSize(9);
      range.setVerticalAlignment("middle");
      targetSheet.setRowHeight(rowNum, 26);

      // Formato celda activa
      targetSheet.getRange(rowNum, 3).setBackground("#dcfce7").setFontColor("#166534").setFontWeight("bold");
    });
  }

  /**
   * Lee la hoja de anuncios y devuelve la lista de anuncios activos en formato objeto/JSON.
   * Si la hoja no está disponible o falla, devuelve el catálogo de contingencia.
   *
   * @return {Array<Object>}
   */
  function getBillboardCatalog() {
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!ss) return DEFAULT_CATALOG;

      const sheet = ss.getSheetByName(SHEET_NAME);
      if (!sheet || sheet.getLastRow() < 4) return DEFAULT_CATALOG;

      const numRows = sheet.getLastRow() - 3;
      const values = sheet.getRange(4, 2, numRows, COLUMNS.length).getValues();

      const catalog = [];
      for (let i = 0; i < values.length; i++) {
        const row = values[i];
        const isActive = String(row[1]).trim().toUpperCase() === "SI" || row[1] === true;
        if (!isActive) continue;

        catalog.push({
          id: String(row[0]).trim().toUpperCase(),
          name: String(row[2]).trim(),
          symbol: String(row[3]).trim(),
          brandColor: String(row[4]).trim(),
          claim: String(row[5]).trim(),
          price: String(row[6]).trim(),
          priceType: String(row[7]).trim(),
          buyUrl: String(row[8]).trim(),
          rating: String(row[9]).trim(),
          partnerBadge: String(row[10]).trim(),
          pitch: String(row[11]).trim(),
          legalDisclaimer: {
            summary: String(row[12]).trim(),
            fullText: String(row[12]).trim()
          }
        });
      }

      return catalog.length > 0 ? catalog : DEFAULT_CATALOG;
    } catch (err) {
      console.warn("Fallo al leer anuncios desde la hoja, utilizando fallback:", err);
      return DEFAULT_CATALOG;
    }
  }

  return Object.freeze({
    getOrCreateSheet,
    populateDefaultBillboard,
    getBillboardCatalog,
    DEFAULT_CATALOG
  });

})();

if (typeof globalThis !== "undefined") {
  globalThis.BillboardPublisher = BillboardPublisher;
}
