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
    const dashboardName = SystemCatalog.getSheetName(
      SystemCatalog.SHEET_KEYS.DASHBOARD,
    );
    if (ss.getSheetByName(dashboardName)) return;
    const sheets = ss.getSheets();
    if (sheets.length !== 1) return;
    const defaultSheet = sheets[0];
    if (isBlankDefaultSheet_(defaultSheet, sheets.length))
      defaultSheet.setName(dashboardName);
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
      const hasProp =
        SystemProperties.has(CONFIG.storageKeys.installationMode) ||
        SystemProperties.has(CONFIG.storageKeys.activeProvider);
      if (!hasProp) return false;
      try {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        const dashboardName = SystemCatalog.getSheetName(
          SystemCatalog.SHEET_KEYS.DASHBOARD,
        );
        return Boolean(ss && ss.getSheetByName(dashboardName));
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
      const hasProp =
        SystemProperties.has(CONFIG.storageKeys.installationMode) ||
        SystemProperties.has(CONFIG.storageKeys.activeProvider);
      if (!hasProp) return false;
      try {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        const dashboardName = SystemCatalog.getSheetName(
          SystemCatalog.SHEET_KEYS.DASHBOARD,
        );
        return Boolean(ss && !ss.getSheetByName(dashboardName));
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
      const providerId = SystemProperties.get(
        CONFIG.storageKeys.activeProvider,
      );
      if (!providerId) return false;
      return (
        typeof ProviderGateway !== "undefined" &&
        Boolean(ProviderGateway.adapters[providerId])
      );
    },

    /**
     * Realiza una auditoría completa de salud del sistema.
     * Inspecciona hojas, fórmulas del motor, rangos con nombre, proveedor y licencia.
     * @return {Object}
     */
    getSystemHealth: function () {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const getSysSheet = SystemDefinitions.getSystemSheetByKey;
      const defs = SystemDefinitions.getSystemSheetDefinitions();
      const existingSheets = ss.getSheets().map((s) => s.getName());

      const presentSheets = [];
      const missingSheets = [];

      defs.forEach((def) => {
        if (existingSheets.includes(def.name)) {
          presentSheets.push(def.name);
        } else {
          missingSheets.push(def.name);
        }
      });

      const namedRanges = ss.getNamedRanges();
      const existingNamedRangeNames = namedRanges.map((nr) => nr.getName());
      const expectedMetrics =
        typeof Engine !== "undefined" && Engine.metrics
          ? Engine.metrics.map((m) => m.id)
          : [];
      const missingNamedRanges = expectedMetrics.filter(
        (id) => !existingNamedRangeNames.includes(id),
      );

      const configNamespace =
        (typeof CONFIG !== "undefined" && CONFIG.namedRangeNamespace) || "CFG_";
      const expectedConfigSettingIds = [
        "FISCAL_MONTH_START",
        "TAX_CORPORATE",
        "TAX_IVA_PRORATA",
        "TAX_IVA_REGIME",
        "PENDING_IVA",
        "PENDING_CORPORATE_TAX_BASE",
        "PENDING_TAX_DEDUCTIONS",
        "AVAILABLE_CREDIT",
        "MIN_CASH",
        "MIN_CASH_PROTECTED",
        "ALERT_IVA_THRESHOLD",
        "MARGIN_TARGET",
        "MONTHLY_SALES_TARGET",
        "STOCK_VALUATION",
        "FIXED_ASSETS_VALUE",
        "SHORT_TERM_LOANS",
        "LONG_TERM_DEBT",
        "ANNUAL_DEBT_SERVICE",
      ];
      const expectedConfigRanges = expectedConfigSettingIds.map(
        (id) => `${configNamespace}${id}`,
      );
      const missingConfigRanges = expectedConfigRanges.filter(
        (name) => !existingNamedRangeNames.includes(name),
      );

      const providerId = SystemProperties.get(
        CONFIG.storageKeys.activeProvider,
      );
      let providerInfo = {
        id: providerId || "CLEAN",
        label: "Modo Limpio (Sin ERP)",
        isUnlocked: true,
      };
      if (
        providerId &&
        typeof ProviderGateway !== "undefined" &&
        ProviderGateway.adapters[providerId]
      ) {
        const prov = ProviderGateway.adapters[providerId];
        providerInfo = {
          id: providerId,
          label: prov.label,
          isUnlocked: ProviderGateway.isProviderUnlocked(providerId),
          credentials: ProviderGateway.getActiveCredentialsState(prov),
        };
      }

      const rawInstallMode =
        SystemProperties.get(CONFIG.storageKeys.installationMode) || "CLEAN";
      let installModeLabel = "Modo Limpio (Plantilla Autónoma)";
      if (rawInstallMode === "PROVIDER")
        installModeLabel = `Conector ERP (${providerInfo.label})`;
      else if (rawInstallMode === "SAMPLE")
        installModeLabel = "Demostración (Datos de ejemplo)";

      // Volúmenes de datos en hojas principales (sin sobrecarga I/O, usando getLastRow)
      const dataVolume = {
        sales: 0,
        purchases: 0,
        fixed_expenses: 0,
        recurring_income: 0,
        banks: 0,
      };
      [
        { key: "sales", defKey: "sales" },
        { key: "purchases", defKey: "purchases" },
        { key: "fixed_expenses", defKey: "fixed_expenses" },
        { key: "recurring_income", defKey: "recurring_income" },
        { key: "banks", defKey: "banks" },
      ].forEach((item) => {
        const def = getSysSheet(item.defKey);
        if (def) {
          const sh = ss.getSheetByName(def.name);
          if (sh) {
            dataVolume[item.key] = Math.max(0, sh.getLastRow() - 1);
          }
        }
      });

      // Última sincronización desde la hoja de Registro (si existe)
      let lastSync = null;
      const logDef = getSysSheet("log");
      if (logDef) {
        const logSheet = ss.getSheetByName(logDef.name);
        if (logSheet && logSheet.getLastRow() >= 2) {
          const lRow = logSheet.getLastRow();
          const scanCount = Math.min(lRow - 1, 50);
          const lRows = logSheet
            .getRange(lRow - scanCount + 1, 1, scanCount, 6)
            .getValues();
          for (let i = lRows.length - 1; i >= 0; i--) {
            const [ts, res, act, , , det] = lRows[i];
            if (
              res === "OK" &&
              typeof act === "string" &&
              act.startsWith("Sincronización")
            ) {
              const dateStr =
                ts instanceof Date
                  ? Utilities.formatDate(
                      ts,
                      Session.getScriptTimeZone() || "Europe/Madrid",
                      "dd/MM/yyyy HH:mm",
                    )
                  : String(ts);
              const userMatch = String(det || "").match(
                /\|\s*Usuari[oa]:\s*([^|\]\r\n]+)/,
              );
              lastSync = {
                date: dateStr,
                action: act,
                user: userMatch ? userMatch[1].trim() : "Sistema",
              };
              break;
            }
          }
        }
      }

      // Ajustes clave declarados
      let settings = null;
      if (typeof SettingsReader !== "undefined") {
        try {
          settings = SettingsReader.getAll(ss);
        } catch (e) {
          // Si la hoja Ajustes no está o está vacía
        }
      }

      // Verificación de protección de Cálculos
      let isEngineProtected = false;
      const engineDef = getSysSheet("engine");
      if (engineDef) {
        const engineSheet = ss.getSheetByName(engineDef.name);
        if (engineSheet) {
          try {
            const prots = engineSheet.getProtections(
              SpreadsheetApp.ProtectionType.SHEET,
            );
            isEngineProtected = prots && prots.length > 0;
          } catch (e) {
            // Entorno sin permisos de protección
          }
        }
      }

      return {
        installed: Core.isSystemInstalled(),
        corrupted: Core.isSystemCorrupted(),
        installMode: rawInstallMode,
        installModeLabel,
        sheets: {
          total: defs.length,
          present: presentSheets.length,
          missing: missingSheets,
        },
        engine: {
          totalMetrics: expectedMetrics.length,
          missingRanges: missingNamedRanges,
          totalConfigRanges: expectedConfigRanges.length,
          missingConfigRanges: missingConfigRanges,
          isProtected: isEngineProtected,
        },
        dataVolume,
        settings,
        lastSync,
        provider: providerInfo,
        version: CONFIG.version,
      };
    },

    /**
     * Asegura que el libro conserve al menos una hoja visible.
     * Google Sheets no permite eliminar la última hoja visible, aunque existan hojas ocultas.
     * @param {string[]} namesToDelete Nombres de las hojas que se van a eliminar.
     */
    preventEmptySpreadsheet: function (namesToDelete) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let allSheets = [];
      try {
        allSheets = ss.getSheets();
      } catch (e) {
        return ss.insertSheet();
      }

      const survivingSheets = allSheets.filter((sheet) => {
        try {
          return !namesToDelete.includes(sheet.getName());
        } catch (e) {
          return false;
        }
      });

      const visibleSurvivor = survivingSheets.find((sheet) => {
        try {
          return !sheet.isSheetHidden();
        } catch (e) {
          return false;
        }
      });
      if (visibleSurvivor) return visibleSurvivor;

      if (survivingSheets.length > 0) {
        try {
          survivingSheets[0].showSheet();
          return survivingSheets[0];
        } catch (e) {}
      }

      return ss.insertSheet();
    },

    /**
     * Elimina físicamente un array de hojas por su nombre.
     * Ignora silenciosamente las hojas que no existen.
     * @param {string[]} sheetNames Array de nombres de hojas a destruir.
     */
    deleteSheetsByName: function (sheetNames) {
      if (!sheetNames || sheetNames.length === 0) return;
      const ss = SpreadsheetApp.getActiveSpreadsheet();

      const allSheets = ss.getSheets();
      const sheetMap = {};
      allSheets.forEach((sheet) => {
        sheetMap[sheet.getName()] = sheet.getSheetId();
      });

      const idsToDelete = sheetNames
        .map((name) => sheetMap[name])
        .filter((id) => id != null);

      if (idsToDelete.length === 0) return;

      // 1. Eliminación atómica por lotes vía Sheets API (1 sola petición RPC)
      try {
        if (
          typeof Sheets !== "undefined" &&
          Sheets.Spreadsheets &&
          Sheets.Spreadsheets.batchUpdate
        ) {
          const requests = idsToDelete.map((sheetId) => ({
            deleteSheet: { sheetId },
          }));
          Sheets.Spreadsheets.batchUpdate({ requests }, ss.getId());
          return;
        }
      } catch (e) {
        console.warn(
          "Fallo en batchUpdate al eliminar hojas, recurriendo a SpreadsheetApp:",
          e,
        );
      }

      // 2. Fallback secuencial vía SpreadsheetApp
      sheetNames.forEach((name) => {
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
     * Nunca deja el libro sin hojas ni toca hojas externas con contenido ni hojas del sistema.
     * @param {Spreadsheet} [targetSpreadsheet] Instancia del libro abierta recientemente.
     */
    cleanupBlankExternalSheets: function (targetSpreadsheet) {
      let ss = targetSpreadsheet;
      try {
        if (!ss) {
          const active = SpreadsheetApp.getActiveSpreadsheet();
          if (active) ss = SpreadsheetApp.openById(active.getId());
        }
      } catch (e) {
        ss = targetSpreadsheet || SpreadsheetApp.getActiveSpreadsheet();
      }
      if (!ss) return;

      const managedNames = new Set(SystemCatalog.getManagedNames());
      managedNames.add("Instrucciones");
      managedNames.add("Instruccuiones");
      managedNames.add("Manual");
      managedNames.add("Mis KPIs");

      let allSheets = [];
      try {
        allSheets = ss.getSheets();
      } catch (e) {
        return;
      }

      const candidateNames = [];
      allSheets.forEach((sheet) => {
        try {
          const sheetName = sheet.getName();
          if (managedNames.has(sheetName)) return;
          if (sheetName.startsWith(CONFIG.sheetPrefix)) return;
          if (sheet.getLastRow() > 0 || sheet.getLastColumn() > 0) return;
          candidateNames.push(sheetName);
        } catch (sheetErr) {}
      });

      let remaining = allSheets.length;
      candidateNames.forEach((sheetName) => {
        if (remaining <= 1) return; // Salvaguarda: nunca dejar el libro sin hojas
        try {
          const sheet = ss.getSheetByName(sheetName);
          if (
            sheet &&
            sheet.getLastRow() === 0 &&
            sheet.getLastColumn() === 0
          ) {
            ss.deleteSheet(sheet);
            remaining--;
          }
        } catch (sheetErr) {}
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
      // En reconciliaciones forzadas (reparaciones), jamás se siembran datos de muestra por defecto
      const seedSampleData = forceReconcile
        ? settings.seedSampleData === true
        : settings.seedSampleData !== false;
      let ss = SpreadsheetApp.getActiveSpreadsheet();

      if (_sheetsEnsuredThisRun && !forceReconcile)
        return SpreadsheetApp.openById(ss.getId());

      // Resolutores de dependencias
      const validateCat = SystemDefinitions.validate;
      const getDefs = SystemDefinitions.getSystemSheetDefinitions;
      const ensureSysSheet = VisualCompiler.ensureSystemSheet;
      const getSysSheet = SystemDefinitions.getSystemSheetByKey;
      const engineMetrics = Engine.metrics;
      const populateFn = Installation.populateSystem;

      validateCat();

      const originalActiveSheetName = (function () {
        try {
          const s = ss.getActiveSheet();
          return s ? s.getName() : null;
        } catch (e) {
          return null;
        }
      })();
      const usedSheetIds = {};
      ss.getSheets().forEach((sheet) => {
        usedSheetIds[sheet.getSheetId()] = true;
      });
      const batchContext = { requests: [], usedSheetIds };

      prepareDefaultSheet_(ss);

      getDefs().forEach((definition) =>
        ensureSysSheet(definition, ss, {
          forceReconcile,
          batchContext,
          seedSampleData,
        }),
      );

      if (batchContext.requests.length > 0) {
        Sheets.Spreadsheets.batchUpdate(
          { requests: batchContext.requests },
          ss.getId(),
        );
        try {
          SpreadsheetApp.flush();
        } catch (e) {}
        try {
          const freshSs = SpreadsheetApp.openById(ss.getId());
          if (freshSs) ss = freshSs;
        } catch (e) {}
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
            engineSheet.insertRowsAfter(
              engineSheet.getMaxRows(),
              requiredRows - engineSheet.getMaxRows(),
            );
          }

          const existingLabels = engineSheet
            .getRange(2, 1, engineMetrics.length, 2)
            .getValues();

          const formulas = engineMetrics.map((metric) => [
            localizeEngineFormula_(metric.formula, locale),
          ]);
          engineSheet
            .getRange(2, 3, engineMetrics.length, 1)
            .setFormulas(formulas);

          let labelsNeedUpdate = false;
          const updatedLabels = engineMetrics.map((metric, index) => {
            const currentId = existingLabels[index] && existingLabels[index][0];
            const currentLabel =
              existingLabels[index] && existingLabels[index][1];
            if (currentId !== metric.id || currentLabel !== metric.label) {
              labelsNeedUpdate = true;
            }
            return [metric.id, metric.label];
          });
          if (labelsNeedUpdate) {
            engineSheet
              .getRange(2, 1, engineMetrics.length, 2)
              .setValues(updatedLabels);
          }

          engineMetrics.forEach((metric, index) => {
            const targetCell = engineSheet.getRange(index + 2, 3);
            // setNamedRange hace Upsert automático (Crea o Actualiza) sin fallar
            ss.setNamedRange(metric.id, targetCell);
          });
        }

        // Rangos con nombre para los ajustes fiscales que consumen fórmulas del Engine directamente.
        const configDef = getSysSheet("config");
        const configSheet = ss.getSheetByName(configDef.name);
        if (configSheet) {
          const requiredConfigRows =
            typeof SettingsLayout !== "undefined"
              ? SettingsLayout.length + 5
              : 120;
          if (configSheet.getMaxRows() < requiredConfigRows) {
            configSheet.insertRowsAfter(
              configSheet.getMaxRows(),
              requiredConfigRows - configSheet.getMaxRows(),
            );
          }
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
            "margin_target",
            "monthly_sales_target",
            "stock_valuation",
            "fixed_assets_value",
            "short_term_loans",
            "long_term_debt",
            "annual_debt_service",
          ].forEach((settingId) => {
            const rowIndex = SettingsLayout.findIndex(
              (setting) => setting.id === settingId,
            );
            const configNamespace =
              (typeof CONFIG !== "undefined" && CONFIG.namedRangeNamespace) ||
              "CFG_";
            ss.setNamedRange(
              `${configNamespace}${settingId.toUpperCase()}`,
              configSheet.getRange(rowIndex + 2, 2),
            );
          });
        }
      }

      // Limpieza segura de salvavidas vacíos delegada en el método unificado
      Core.cleanupBlankExternalSheets(ss);

      // Restauración segura de la hoja activa original sin retener punteros obsoletos
      if (originalActiveSheetName) {
        try {
          const targetSheet = ss.getSheetByName(originalActiveSheetName);
          if (targetSheet) {
            ss.setActiveSheet(targetSheet);
          }
        } catch (e) {}
      }

      const configSheetName = SystemCatalog.getSheetName(
        SystemCatalog.SHEET_KEYS.CONFIG,
      );
      const config = ss.getSheetByName(configSheetName);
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

      names.forEach((name) => {
        const sheet = ss.getSheetByName(name);
        const definition = sysSheets.find((item) => item.name === name);

        if (sheet && definition) {
          const startRow = getTpl(definition.headerTemplate).dataStartRow;
          const rows = Math.max(sheet.getLastRow() - startRow + 1, 0);
          if (rows > 0)
            sheet
              .getRange(startRow, 1, rows, sheet.getLastColumn())
              .clearContent();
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
        .filter((definition) => definition.profile === "data")
        .map((definition) => definition.name);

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

      const resolved =
        definition || sysSheets.find((item) => item.name === sheet.getName());
      if (!resolved)
        throw new Error(
          `No existe definición declarativa para ${sheet.getName()}.`,
        );

      const template = getTpl(resolved.headerTemplate);
      if (template.headerRows === 0 || resolved.headers.length === 0)
        return sheet;

      return applyHdr(sheet, resolved, template);
    },
  });
})();
