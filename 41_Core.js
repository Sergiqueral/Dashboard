/**
 * 41_Core.js
 * Nivel: Infraestructura / Aplicación (Core)
 * Responsabilidad: Gestión del estado de la instalación, limpieza y preparación de hojas.
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 */

const Core = (function() {

  // Variable de estado protegida para la caché de infraestructura en esta ejecución
  let _sheetsEnsuredThisRun = false;

  /**
   * PRIVADA: Localiza las fórmulas del motor según el idioma del libro.
   */
  function localizeEngineFormula_(formula, locale) {
    if (!String(locale || "").toLowerCase().startsWith("es")) return formula;

    return formula
      .split('"')
      .map((segment, index) => {
        if (index % 2 === 1) return segment;
        return segment.replace(/,/g, ";");
      })
      .join('"');
  }

  /**
   * PRIVADA: Reutiliza la hoja vacía predeterminada como Dashboard cuando es seguro.
   */
  function prepareDefaultSheet_(ss) {
    if (ss.getSheetByName(CONFIG.sheets.dashboard)) return;
    const sheets = ss.getSheets();
    if (sheets.length !== 1) return;
    const defaultSheet = sheets[0];
    if (isBlankDefaultSheet_(defaultSheet, sheets.length)) defaultSheet.setName(CONFIG.sheets.dashboard);
  }

  /**
   * PRIVADA: Determina si una hoja es la hoja vacía predeterminada de Google Sheets.
   */
  function isBlankDefaultSheet_(sheet, totalSheets) {
    if (!sheet || totalSheets !== 1) return false;
    if (sheet.getLastRow() > 1 || sheet.getLastColumn() > 1) return false;
    return sheet.getRange(1, 1).getDisplayValue() === "";
  }

  // --- API PÚBLICA DEL CORE ---
  return Object.freeze({

    /**
     * Detecta si el sistema está completamente instalado y configurado.
     * Un sistema solo se considera instalado al 100% si posee un proveedor activo registrado.
     * Si la instalación se interrumpió a la mitad, devolverá false para permitir la autorreparación.
     *
     * @return {boolean} True si el sistema está instalado y listo para operar.
     */
    isSystemInstalled: function() {
      // Resolución de dependencia segura hacia SystemProperties
      const hasProp = typeof SystemProperties !== "undefined" ? SystemProperties.has : hasSysProperty;
      return hasProp(CONFIG.activeProviderProperty);
    },

    /**
     * Comprueba si existen restos de hojas o un estado de instalación incompleto.
     * @return {boolean} True si hay hojas gestionadas en el libro.
     */
    hasSystemSheets: function() {
      const managedNames = Object.values(CONFIG.sheets).filter(name => name !== CONFIG.sheets.log);
      return SpreadsheetApp.getActiveSpreadsheet().getSheets().some(sheet => managedNames.includes(sheet.getName()));
    },

    /**
     * Asegura que el libro conserve al menos una hoja visible.
     * Google Sheets no permite eliminar la última hoja visible, aunque existan hojas ocultas.
     * @param {string[]} namesToDelete Nombres de las hojas que se van a eliminar.
     */
    preventEmptySpreadsheet: function(namesToDelete) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const survivingSheets = ss.getSheets().filter(sheet => !namesToDelete.includes(sheet.getName()));

      const visibleSurvivor = survivingSheets.find(sheet => !sheet.isSheetHidden());
      if (visibleSurvivor) return visibleSurvivor;

      if (survivingSheets.length > 0) {
        survivingSheets[0].showSheet();
        return survivingSheets[0];
      }

      return ss.insertSheet();
    },

    /**
     * Elimina físicamente un array de hojas por su nombre.
     * Ignora silenciosamente las hojas que no existen.
     * @param {string[]} sheetNames Array de nombres de hojas a destruir.
     */
    deleteSheetsByName: function(sheetNames) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      sheetNames.forEach(name => {
        const sheet = ss.getSheetByName(name);
        if (sheet) ss.deleteSheet(sheet);
      });
    },

    /**
     * SOLDADO: Invalida la caché de infraestructura en memoria.
     */
    invalidateSheetCache: function() {
      _sheetsEnsuredThisRun = false;
    },

    /**
     * Elimina hojas externas vacías (0 datos) para no dejar restos como "Hoja 6" tras instalar/desinstalar.
     * Nunca deja el libro sin hojas ni toca hojas externas con contenido.
     */
    cleanupBlankExternalSheets: function() {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const managedNames = Object.values(CONFIG.sheets);
      const allSheets = ss.getSheets();
      let remaining = allSheets.length; // Contador local para no releer

      allSheets.forEach(sheet => {
        if (remaining <= 1) return; // Salvaguarda
        if (managedNames.includes(sheet.getName())) return;
        if (sheet.getLastRow() > 0 || sheet.getLastColumn() > 0) return;
        ss.deleteSheet(sheet);
        remaining--;
      });
    },

    /**
     * Crea las hojas gestionadas y prepara sus cabeceras.
     * Idempotente dentro de una misma ejecución.
     * @return {Spreadsheet} Libro activo preparado.
     */
    ensureSheets: function(options) {
      const settings = options || {};
      const forceReconcile = settings.forceReconcile === true;
      let ss = SpreadsheetApp.getActiveSpreadsheet();

      if (_sheetsEnsuredThisRun && !forceReconcile) return SpreadsheetApp.openById(ss.getId());

      // Resolutores de dependencias
      const validateCat = typeof SystemDefinitions !== "undefined" ? SystemDefinitions.validate : validateSystemCatalog;
      const getDefs = typeof SystemDefinitions !== "undefined" ? SystemDefinitions.getSystemSheetDefinitions : getSystemSheetDefinitions;
      const ensureSysSheet = typeof VisualCompiler !== "undefined" ? VisualCompiler.ensureSystemSheet : ensureSystemSheet;
      const getSysSheet = typeof SystemDefinitions !== "undefined" ? SystemDefinitions.getSystemSheetByKey : getSystemSheetByKey;
      const engineMetrics = typeof Engine !== "undefined" ? Engine.metrics : ENGINE_METRICS;
      const populateFn = typeof Installation !== "undefined" && Installation.populateSystem ? Installation.populateSystem : (typeof populateSystem !== "undefined" ? populateSystem : () => {});

      validateCat();

      const originalActiveSheet = ss.getActiveSheet();
      const usedSheetIds = {};
      ss.getSheets().forEach(sheet => { usedSheetIds[sheet.getSheetId()] = true; });
      const batchContext = { requests: [], usedSheetIds };

      prepareDefaultSheet_(ss);

      getDefs().forEach(definition => ensureSysSheet(definition, ss, { forceReconcile, batchContext }));

      if (batchContext.requests.length > 0) {
        Sheets.Spreadsheets.batchUpdate({ requests: batchContext.requests }, ss.getId());
        ss = SpreadsheetApp.openById(ss.getId());
      }

      // INYECCIÓN ITERATIVA LOCALIZADA
      if (forceReconcile || !_sheetsEnsuredThisRun) {
        const engineDef = getSysSheet("engine");
        const engineSheet = ss.getSheetByName(engineDef.name);
        if (engineSheet) {
          const locale = ss.getSpreadsheetLocale().toLowerCase();

          engineMetrics.forEach((metric, index) => {
            const localizedFormula = localizeEngineFormula_(metric.formula, locale);
            const targetCell = engineSheet.getRange(index + 2, 3);

            // Inyectamos la fórmula
            targetCell.setFormula(localizedFormula);

            // SOLUCIÓN DEFINITIVA: Asignación nativa de Rangos con Nombre
            // setNamedRange hace Upsert automático (Crea o Actualiza) sin fallar
            ss.setNamedRange(metric.id, targetCell);
          });
        }
      }

      // Limpieza en línea segura de salvavidas vacíos
      const managedNames = Object.values(CONFIG.sheets);
      const sheets = ss.getSheets();
      if (sheets.length > managedNames.length) {
        sheets.forEach(sheet => {
          if (!managedNames.includes(sheet.getName()) && sheet.getLastRow() === 0 && sheet.getLastColumn() === 0) {
            if (ss.getSheets().length > 1) ss.deleteSheet(sheet);
          }
        });
      }

      // CORRECCIÓN: Verificamos si la hoja original no fue eliminada por el barrendero
      if (originalActiveSheet) {
        const sheetStillExists = ss.getSheets().some(s => s.getSheetId() === originalActiveSheet.getSheetId());
        if (sheetStillExists && ss.getActiveSheet().getSheetId() !== originalActiveSheet.getSheetId()) {
          ss.setActiveSheet(originalActiveSheet);
        }
      }

      const config = ss.getSheetByName(CONFIG.sheets.config);
      if (config && config.getLastRow() <= 1) populateFn();

      _sheetsEnsuredThisRun = true;
      return ss;
    },

    /**
     * SOLO borra el contenido del cuerpo de las hojas indicadas.
     * No gestiona candados, ni logs, ni interfaces.
     *
     * @param {string|string[]} sheetNames Nombre o array de nombres de hojas.
     */
    clearSheetBodies: function(sheetNames) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const names = Array.isArray(sheetNames) ? sheetNames : [sheetNames];

      const sysSheets = typeof SystemDefinitions !== "undefined" ? SystemDefinitions.sheets : SYSTEM_SHEETS;
      const getTpl = typeof SheetUtils !== "undefined" ? SheetUtils.getHeaderTemplate : getHeaderTemplate;

      names.forEach(name => {
        const sheet = ss.getSheetByName(name);
        const definition = sysSheets.find(item => item.name === name);

        if (sheet && definition) {
          const startRow = getTpl(definition.headerTemplate).dataStartRow;
          const rows = Math.max(sheet.getLastRow() - startRow + 1, 0);
          if (rows > 0) sheet.getRange(startRow, 1, rows, sheet.getLastColumn()).clearContent();
        }
      });
    },

    /** Vacía todas las hojas de datos sin tocar cabeceras, fórmulas ni hojas externas. */
    clearManagedData: function(options) {
      const settings = options || {};

      const getDefs = typeof SystemDefinitions !== "undefined" ? SystemDefinitions.getSystemSheetDefinitions : getSystemSheetDefinitions;
      const rmProts = typeof Installation !== "undefined" && Installation.removeProtections ? Installation.removeProtections : (typeof removeProtections !== "undefined" ? removeProtections : () => {});
      const applyPol = typeof Installation !== "undefined" && Installation.applySheetPolicy ? Installation.applySheetPolicy : (typeof applySheetPolicy !== "undefined" ? applySheetPolicy : () => {});
      const withLock = typeof DocumentLock !== "undefined" ? DocumentLock.withLock : withDocumentLock;

      // El profile "data" determina las hojas que importan la realidad financiera
      const names = getDefs()
        .filter(definition => definition.profile === "data")
        .map(definition => definition.name);

      const run = () => {
        rmProts();
        Core.clearSheetBodies(names);
        if (settings.reprotect !== false) applyPol();
        return true;
      };

      return settings.lock === false ? run() : withLock(1000, run);
    },

    /**
     * Aplica la cabecera declarativa de una hoja y congela todas sus filas.
     * La cantidad de filas congeladas procede de headerTemplate.frozenRows.
     * @param {Sheet} sheet Hoja del sistema.
     * @param {Object=} definition Definicion declarativa; se resuelve por nombre si falta.
     */
    ensureDataHeader: function(sheet, definition) {
      const sysSheets = typeof SystemDefinitions !== "undefined" ? SystemDefinitions.sheets : SYSTEM_SHEETS;
      const getTpl = typeof SheetUtils !== "undefined" ? SheetUtils.getHeaderTemplate : getHeaderTemplate;
      const applyHdr = typeof SheetUtils !== "undefined" ? SheetUtils.applyConfiguredHeader : applyConfiguredHeader;

      const resolved = definition || sysSheets.find(item => item.name === sheet.getName());
      if (!resolved) throw new Error(`No existe definición declarativa para ${sheet.getName()}.`);

      const template = getTpl(resolved.headerTemplate);
      if (template.headerRows === 0 || resolved.headers.length === 0) return sheet;

      return applyHdr(sheet, resolved, template);
    }
  });
})();