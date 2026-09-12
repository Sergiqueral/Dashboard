/**
 * 41_Core.js
 * Nivel: Infraestructura / Aplicación (Core)
 * Responsabilidad: Gestión del estado de la instalación, limpieza y preparación de hojas.
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 */

const Core = (function () {

  // Variable de estado protegida para la caché de infraestructura en esta ejecución
  let _sheetsEnsuredThisRun = false;

  /**
   * PRIVADA: Localiza las fórmulas del motor según el idioma del libro.
   * Nota: la implementación canónica vive en SheetUtils (15_SheetUtils.js) para evitar duplicación.
   */
  function localizeEngineFormula_(formula, locale) {
    return SheetUtils.localizeFormula(formula, locale);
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
    isSystemInstalled: function () {
      const hasProp = SystemProperties.has(CONFIG.installationModeProperty) || SystemProperties.has(CONFIG.activeProviderProperty);
      if (!hasProp) return false;
      try {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        return Boolean(ss && ss.getSheetByName(CONFIG.sheets.dashboard));
      } catch (e) {
        return hasProp;
      }
    },

    /**
     * Detecta si el sistema se encuentra en un estado dañado o a medio instalar
     * (existen marcas en propiedades pero la hoja Dashboard no existe).
     * @return {boolean}
     */
    isSystemCorrupted: function () {
      const hasProp = SystemProperties.has(CONFIG.installationModeProperty) || SystemProperties.has(CONFIG.activeProviderProperty);
      if (!hasProp) return false;
      try {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        return Boolean(ss && !ss.getSheetByName(CONFIG.sheets.dashboard));
      } catch (e) {
        return false;
      }
    },

    /**
     * Detecta si hay un proveedor de datos realmente configurado.
     * Las instalaciones limpias están instaladas pero NO tienen proveedor hasta que se conecta uno.
     * @return {boolean} True si existe un proveedor activo registrado.
     */
    hasActiveProvider: function () {
      const providerId = SystemProperties.get(CONFIG.activeProviderProperty);
      if (!providerId) return false;
      return typeof ProviderGateway !== "undefined" && Boolean(ProviderGateway.adapters[providerId]);
    },

    /**
     * Realiza una auditoría completa de salud del sistema.
     * Inspecciona hojas, fórmulas del motor, rangos con nombre, proveedor y licencia.
     * @return {Object}
     */
    getSystemHealth: function () {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const defs = SystemDefinitions.getSystemSheetDefinitions();
      const existingSheets = ss.getSheets().map(s => s.getName());

      const presentSheets = [];
      const missingSheets = [];

      defs.forEach(def => {
        if (existingSheets.includes(def.name)) {
          presentSheets.push(def.name);
        } else {
          missingSheets.push(def.name);
        }
      });

      const namedRanges = ss.getNamedRanges();
      const existingNamedRangeNames = namedRanges.map(nr => nr.getName());
      const expectedMetrics = (typeof Engine !== "undefined" && Engine.metrics) ? Engine.metrics.map(m => m.id) : [];
      const missingNamedRanges = expectedMetrics.filter(id => !existingNamedRangeNames.includes(id));

      const providerId = SystemProperties.get(CONFIG.activeProviderProperty);
      let providerInfo = { id: providerId || "CLEAN", label: "Modo Limpio (Sin ERP)", isUnlocked: true };
      if (providerId && typeof ProviderGateway !== "undefined" && ProviderGateway.adapters[providerId]) {
        const prov = ProviderGateway.adapters[providerId];
        providerInfo = {
          id: providerId,
          label: prov.label,
          isUnlocked: ProviderGateway.isProviderUnlocked(providerId),
          credentials: ProviderGateway.getActiveCredentialsState(prov)
        };
      }

      const installMode = SystemProperties.get(CONFIG.installationModeProperty) || "Desconocido";

      return {
        installed: Core.isSystemInstalled(),
        corrupted: Core.isSystemCorrupted(),
        installMode,
        sheets: {
          total: defs.length,
          present: presentSheets.length,
          missing: missingSheets
        },
        engine: {
          totalMetrics: expectedMetrics.length,
          missingRanges: missingNamedRanges
        },
        provider: providerInfo,
        version: CONFIG.version
      };
    },

    /**
     * Asegura que el libro conserve al menos una hoja visible.
     * Google Sheets no permite eliminar la última hoja visible, aunque existan hojas ocultas.
     * @param {string[]} namesToDelete Nombres de las hojas que se van a eliminar.
     */
    preventEmptySpreadsheet: function (namesToDelete) {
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
    deleteSheetsByName: function (sheetNames) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      sheetNames.forEach(name => {
        const sheet = ss.getSheetByName(name);
        if (sheet) ss.deleteSheet(sheet);
      });
    },

    /**
     * SOLDADO: Invalida la caché de infraestructura en memoria.
     */
    invalidateSheetCache: function () {
      _sheetsEnsuredThisRun = false;
    },

    /**
     * Elimina hojas externas vacías (0 datos) para no dejar restos como "Hoja 6" tras instalar/desinstalar.
     * Nunca deja el libro sin hojas ni toca hojas externas con contenido.
     */
    cleanupBlankExternalSheets: function () {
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
    ensureSheets: function (options) {
      const settings = options || {};
      const forceReconcile = settings.forceReconcile === true;
      const seedSampleData = settings.seedSampleData !== false; // Instalación limpia pasa "false" para no crear datos de muestra
      let ss = SpreadsheetApp.getActiveSpreadsheet();

      if (_sheetsEnsuredThisRun && !forceReconcile) return SpreadsheetApp.openById(ss.getId());

      // Resolutores de dependencias
      const validateCat = SystemDefinitions.validate;
      const getDefs = SystemDefinitions.getSystemSheetDefinitions;
      const ensureSysSheet = VisualCompiler.ensureSystemSheet;
      const getSysSheet = SystemDefinitions.getSystemSheetByKey;
      const engineMetrics = Engine.metrics;
      const populateFn = Installation.populateSystem;

      validateCat();

      const originalActiveSheet = ss.getActiveSheet();
      const usedSheetIds = {};
      ss.getSheets().forEach(sheet => { usedSheetIds[sheet.getSheetId()] = true; });
      const batchContext = { requests: [], usedSheetIds };

      prepareDefaultSheet_(ss);

      getDefs().forEach(definition => ensureSysSheet(definition, ss, { forceReconcile, batchContext, seedSampleData }));

      if (batchContext.requests.length > 0) {
        Sheets.Spreadsheets.batchUpdate({ requests: batchContext.requests }, ss.getId());
        ss = SpreadsheetApp.openById(ss.getId());
      }

      // Las validaciones que dependen de otra hoja se instalan una vez que
      // todas las hojas del lote existen, evitando referencias prematuras.
      VisualCompiler.applyRelationalValidations(ss);

      // INYECCIÓN ITERATIVA LOCALIZADA
      if (forceReconcile || !_sheetsEnsuredThisRun) {
        const engineDef = getSysSheet("engine");
        const engineSheet = ss.getSheetByName(engineDef.name);
        if (engineSheet) {
          const locale = ss.getSpreadsheetLocale().toLowerCase();

          // AUTOCURACIÓN: si el catálogo de métricas creció, ampliamos la hoja antes de inyectar
          const requiredRows = engineMetrics.length + 1;
          if (engineSheet.getMaxRows() < requiredRows) {
            engineSheet.insertRowsAfter(engineSheet.getMaxRows(), requiredRows - engineSheet.getMaxRows());
          }

          const existingLabels = engineSheet.getRange(2, 1, engineMetrics.length, 2).getValues();

          engineMetrics.forEach((metric, index) => {
            const localizedFormula = localizeEngineFormula_(metric.formula, locale);
            const targetCell = engineSheet.getRange(index + 2, 3);

            // Inyectamos la fórmula
            targetCell.setFormula(localizedFormula);

            // AUTOCURACIÓN: sincronizamos ID y descripción de métricas nuevas o renombradas
            if (existingLabels[index][0] !== metric.id || existingLabels[index][1] !== metric.label) {
              engineSheet.getRange(index + 2, 1, 1, 2).setValues([[metric.id, metric.label]]);
            }

            // SOLUCIÓN DEFINITIVA: Asignación nativa de Rangos con Nombre
            // setNamedRange hace Upsert automático (Crea o Actualiza) sin fallar
            ss.setNamedRange(metric.id, targetCell);
          });
        }

        // Rangos con nombre para los ajustes fiscales que consumen fórmulas del Engine directamente.
        const configDef = getSysSheet("config");
        const configSheet = ss.getSheetByName(configDef.name);
        if (configSheet) {
          [
            "fiscal_month_start",
            "tax_corporate",
            "tax_iva_prorata",
            "tax_iva_regime",
            "pending_iva",
            "pending_corporate_tax_base",
            "pending_tax_deductions",
            "available_credit",
            "min_cash",
            "min_cash_protected",
            "alert_iva_threshold",
            "margin_target"
          ].forEach(settingId => {
            const rowIndex = SettingsLayout.findIndex(setting => setting.id === settingId);
            if (rowIndex === -1) return;
            ss.setNamedRange(`CFG_${settingId.toUpperCase()}`, configSheet.getRange(rowIndex + 2, 2));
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
    clearSheetBodies: function (sheetNames) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const names = Array.isArray(sheetNames) ? sheetNames : [sheetNames];

      const sysSheets = SystemDefinitions.sheets;
      const getTpl = SheetUtils.getHeaderTemplate;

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
    clearManagedData: function (options) {
      const settings = options || {};

      const getDefs = SystemDefinitions.getSystemSheetDefinitions;
      const rmProts = Installation.removeProtections;
      const applyPol = Installation.applySheetPolicy;
      const withLock = DocumentLock.withLock;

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
    ensureDataHeader: function (sheet, definition) {
      const sysSheets = SystemDefinitions.sheets;
      const getTpl = SheetUtils.getHeaderTemplate;
      const applyHdr = SheetUtils.applyConfiguredHeader;

      const resolved = definition || sysSheets.find(item => item.name === sheet.getName());
      if (!resolved) throw new Error(`No existe definición declarativa para ${sheet.getName()}.`);

      const template = getTpl(resolved.headerTemplate);
      if (template.headerRows === 0 || resolved.headers.length === 0) return sheet;

      return applyHdr(sheet, resolved, template);
    }
  });
})();