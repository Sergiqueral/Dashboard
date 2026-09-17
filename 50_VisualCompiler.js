/**
 * 50_VisualCompiler.js
 * Nivel: Presentación (Compilación de Hojas y Google Sheets API)
 * Responsabilidad: Motor de compilación visual y peticiones (requests) del Advanced Sheets Service.
 * Patrón: Namespace (IIFE) para ocultar todos los constructores de requests del ámbito global.
 */

const VisualCompiler = (function () {
  /**
   * Convierte un índice de columna (0-based) en su notación A1 (soporta A-Z, AA-ZZ, etc.).
   */
  function columnLetter_(index) {
    if (typeof index !== "number" || index < 0) return "A";
    let temp = index + 1;
    let letter = "";
    while (temp > 0) {
      const mod = (temp - 1) % 26;
      letter = String.fromCharCode(65 + mod) + letter;
      temp = Math.floor((temp - 1) / 26);
    }
    return letter;
  }

  /**
   * MIGRACIÓN: reordena las columnas de una hoja existente para que coincidan con el catálogo,
   * arrastrando los datos del usuario. Solo actúa si las cabeceras son las mismas en otro orden.
   */
  function migrateColumnOrder_(sheet, definition) {
    const expected = definition.headers;
    if (!expected || expected.length === 0 || Array.isArray(expected[0]))
      return;
    if (sheet.getLastColumn() < expected.length || sheet.getLastRow() < 1)
      return;

    const current = sheet
      .getRange(1, 1, 1, expected.length)
      .getDisplayValues()[0];
    if (JSON.stringify(current) === JSON.stringify(expected)) return;
    if (!expected.every((header) => current.includes(header))) return; // Cabeceras distintas: lo resolverá la reconciliación normal

    expected.forEach((header, targetIndex) => {
      const headersNow = sheet
        .getRange(1, 1, 1, expected.length)
        .getDisplayValues()[0];
      const fromIndex = headersNow.indexOf(header);
      if (fromIndex === -1 || fromIndex === targetIndex) return;
      sheet.moveColumns(
        sheet.getRange(1, fromIndex + 1, 1, 1),
        targetIndex + 1,
      );
    });
  }

  /**
   * Sustituye la antigua columna Descripción por Cuenta Bancaria sin perder texto:
   * combina la descripción anterior con Notas Internas y libera la columna para la cuenta.
   */
  function migrateDescriptionToBankAccount_(sheet, definition) {
    if (
      !sheet ||
      (definition.key !== "fixed_expenses" &&
        definition.key !== "recurring_income")
    )
      return;

    const columnCount = Math.min(
      sheet.getLastColumn(),
      definition.headers.length,
    );
    if (columnCount === 0 || sheet.getLastRow() < 1) return;

    const currentHeaders = sheet
      .getRange(1, 1, 1, columnCount)
      .getDisplayValues()[0];
    const descriptionColumnIndex = currentHeaders.indexOf("Descripción");
    const notesColumnIndex = currentHeaders.indexOf("Notas Internas");
    if (descriptionColumnIndex === -1 || notesColumnIndex === -1) return;

    const dataRowCount = sheet.getLastRow() - 1;
    if (dataRowCount > 0) {
      const descriptions = sheet
        .getRange(2, descriptionColumnIndex + 1, dataRowCount, 1)
        .getValues();
      const notes = sheet
        .getRange(2, notesColumnIndex + 1, dataRowCount, 1)
        .getValues();
      const mergedNotes = notes.map((row, index) => {
        const description = descriptions[index][0];
        const note = row[0];
        const parts = [description, note].filter(
          (value) => value !== "" && value != null,
        );
        return [parts.join("\n")];
      });
      sheet
        .getRange(2, notesColumnIndex + 1, dataRowCount, 1)
        .setValues(mergedNotes);
      sheet
        .getRange(2, descriptionColumnIndex + 1, dataRowCount, 1)
        .clearContent();
    }
  }

  function ensureSystemSheet(definition, spreadsheet, options) {
    const buildOptions = options || {};
    let sheet = spreadsheet.getSheetByName(definition.name);
    const created = !sheet;

    // MIGRACIÓN: elimina la antigua fila de totales (doble cabecera) de las bases de datos.
    // Al borrarla, la cabecera y los datos suben una fila y encajan con la plantilla actual.
    if (
      sheet &&
      definition.headerTemplate === "database" &&
      sheet.getMaxRows() > 1 &&
      sheet.getRange(1, 4).getDisplayValue() === "TOTALES VISIBLES:"
    ) {
      sheet.setFrozenRows(0); // Liberamos la congelación para poder eliminar la fila 1 sin errores
      sheet.deleteRow(1);
      sheet.setFrozenRows(1);
    }

    // MIGRACIÓN: esquema antiguo de Bancos (Nombre/IBAN/...) → tesorería multi-tipo.
    // Inserta las columnas Activo y Tipo, y las rellena para las cuentas ya existentes.
    if (
      sheet &&
      definition.key === "banks" &&
      sheet.getRange(1, 1).getDisplayValue() === "Nombre" &&
      sheet.getRange(1, 2).getDisplayValue() === "IBAN"
    ) {
      sheet.insertColumnsBefore(1, 1); // Nueva col A: Activo (Nombre pasa a B)
      sheet.insertColumnsAfter(2, 1); // Nueva col C: Tipo (IBAN pasa a D)
      const dataRows = sheet.getLastRow() - 1;
      if (dataRows > 0) {
        const names = sheet.getRange(2, 2, dataRows, 1).getValues();
        const hasName = (row) => row[0] !== "" && row[0] != null;
        sheet
          .getRange(2, 1, dataRows, 1)
          .setValues(names.map((row) => [hasName(row) ? "SÍ" : ""]));
        sheet
          .getRange(2, 3, dataRows, 1)
          .setValues(
            names.map((row) => [hasName(row) ? "Cuenta Bancaria" : ""]),
          );
      }
    }

    // MIGRACIÓN: el importe histórico de Bancos se utilizaba como saldo actual.
    // Lo trasladamos a la nueva columna Saldo Actual y dejamos Saldo Inicial vacío
    // para que el usuario configure conscientemente la fecha y el importe de apertura.
    if (
      sheet &&
      definition.key === "banks" &&
      ["Saldo", "Saldo Inicial"].includes(
        sheet.getRange(1, 5).getDisplayValue(),
      ) &&
      sheet.getRange(1, 6).getDisplayValue() === "Uso"
    ) {
      sheet.insertColumnsAfter(5, 1);
      const bankDataRows = sheet.getLastRow() - 1;
      if (bankDataRows > 0) {
        const previousBalances = sheet
          .getRange(2, 5, bankDataRows, 1)
          .getValues();
        sheet.getRange(2, 6, bankDataRows, 1).setValues(previousBalances);
        sheet.getRange(2, 5, bankDataRows, 1).clearContent();
      }
    }

    // MIGRACIÓN: esquema antiguo de Equipo (7 columnas) → contabilidad de contratación (16 columnas).
    // Reubica los datos existentes en el nuevo orden y repone las fórmulas calculadas.
    if (
      sheet &&
      definition.key === "team" &&
      sheet.getRange(1, 1).getDisplayValue() === "Nombre" &&
      sheet.getRange(1, 2).getDisplayValue() === "Fecha Alta"
    ) {
      const teamDataRows = sheet.getLastRow() - 1;
      const oldTeamValues =
        teamDataRows > 0
          ? sheet.getRange(2, 1, teamDataRows, 7).getValues()
          : [];
      if (sheet.getMaxColumns() < 16)
        sheet.insertColumnsAfter(
          sheet.getMaxColumns(),
          16 - sheet.getMaxColumns(),
        );

      if (teamDataRows > 0) {
        // [Nombre, Fecha Alta, Bruto, %SS, Coste, Provisión, Notas] → nuevo esquema (Coste/Provisión se recalculan)
        const migrated = oldTeamValues.map((row) => {
          const hasData = row[0] !== "" && row[0] != null;
          if (!hasData) return new Array(16).fill("");
          return [
            "SÍ",
            row[0],
            "",
            "",
            "",
            "",
            row[1],
            "",
            row[2],
            row[3],
            "",
            "",
            "",
            "",
            "",
            row[6],
          ];
        });
        sheet.getRange(2, 1, teamDataRows, 16).setValues(migrated);

        migrated.forEach((row, index) => {
          if (row[1] === "" || row[1] == null) return;
          const rowNumber = 2 + index;
          sheet
            .getRange(rowNumber, 12)
            .setFormula(`=I${rowNumber}*(1+J${rowNumber})`);
          sheet
            .getRange(rowNumber, 13)
            .setFormula(
              `=SI.ERROR(L${rowNumber}/(F${rowNumber}*(433/100)); 0)`,
            );
          sheet.getRange(rowNumber, 15).setFormula(`=I${rowNumber}*(33/365)`);
        });
      }
    }

    // MIGRACIÓN: esquema antiguo de Ajustes de Saldo (6 col) → movimientos con origen/destino (8 col).
    if (
      sheet &&
      definition.key === "balance_adjustments" &&
      sheet.getRange(1, 3).getDisplayValue() === "Importe" &&
      sheet.getRange(1, 6).getDisplayValue() === "Tipo de Flujo"
    ) {
      const adjDataRows = sheet.getLastRow() - 1;
      const oldAdjValues =
        adjDataRows > 0 ? sheet.getRange(2, 1, adjDataRows, 6).getValues() : [];
      if (sheet.getMaxColumns() < 8)
        sheet.insertColumnsAfter(
          sheet.getMaxColumns(),
          8 - sheet.getMaxColumns(),
        );
      if (adjDataRows > 0) {
        // [Fecha, Concepto, Importe, Categoría, Notas, Tipo de Flujo] → [Fecha, Concepto, Categoría, Tipo de Flujo, Origen, Destino, Importe, Notas]
        const migrated = oldAdjValues.map((row) => {
          const hasData =
            (row[0] !== "" && row[0] != null) ||
            (row[1] !== "" && row[1] != null);
          return hasData
            ? [row[0], row[1], row[3], row[5], "", "", row[2], row[4]]
            : new Array(8).fill("");
        });
        sheet.getRange(2, 1, adjDataRows, 8).setValues(migrated);
      }
    }

    // MIGRACIÓN: esquema antiguo de Inventario (5 col, sin Valor Final) → 6 columnas con fórmula.
    if (
      sheet &&
      definition.key === "inventory" &&
      sheet.getRange(1, 4).getDisplayValue() === "Método"
    ) {
      sheet.insertColumnsAfter(3, 1); // Nueva col D: Valor Final (Método pasa a E, Notas a F)
      const invDataRows = sheet.getLastRow() - 1;
      if (invDataRows > 0) {
        const closeDates = sheet.getRange(2, 1, invDataRows, 1).getValues();
        closeDates.forEach((row, index) => {
          if (row[0] === "" || row[0] == null) return;
          const rowNumber = 2 + index;
          sheet
            .getRange(rowNumber, 4)
            .setFormula(`=B${rowNumber}+C${rowNumber}`);
        });
      }
    }

    // MIGRACIÓN: si el catálogo reordenó las columnas de una tabla maestra, la hoja existente
    // se reordena por nombre de cabecera para no desalinear los datos del usuario.
    if (
      sheet &&
      (definition.key === "fixed_expenses" ||
        definition.key === "recurring_income")
    ) {
      migrateDescriptionToBankAccount_(sheet, definition);
      migrateColumnOrder_(sheet, definition);
    }

    if (
      created &&
      spreadsheet &&
      typeof spreadsheet.insertSheet === "function"
    ) {
      try {
        const totalSheets =
          typeof spreadsheet.getSheets === "function"
            ? spreadsheet.getSheets().length
            : 0;
        const insertIndex = Math.min(
          Math.max(definition.order, 1),
          totalSheets + 1,
        );
        sheet = spreadsheet.insertSheet(definition.name, insertIndex, {
          rows: definition.rows,
          columns: definition.columns,
        });
      } catch (insertErr) {
        if (typeof spreadsheet.getSheetByName === "function") {
          sheet = spreadsheet.getSheetByName(definition.name);
        }
      }
    }

    const metadata = sheet
      ? {
          sheetId: sheet.getSheetId(),
          index: sheet.getIndex() - 1,
          maxRows: sheet.getMaxRows(),
          maxColumns: sheet.getMaxColumns(),
          hidden: sheet.isSheetHidden(),
          hasFilter: Boolean(sheet.getFilter()),
          hasSystemProtection: sheet
            .getProtections(SpreadsheetApp.ProtectionType.SHEET)
            .some(
              (protection) =>
                protection.getDescription() === CONFIG.protectionSignature,
            ),
        }
      : {
          sheetId: allocateBatchSheetId_(buildOptions.batchContext),
          index: definition.order - 1,
          maxRows: definition.rows,
          maxColumns: definition.columns,
          hidden: !definition.visible,
          hasFilter: false,
          hasSystemProtection: false,
        };

    // Resolutor de dependencias: Llama a utilidades externas (15_SheetUtils)
    const checkConfigured = SheetUtils.isConfiguredSheet;

    if (
      !created &&
      !buildOptions.forceReconcile &&
      checkConfigured(sheet, definition)
    ) {
      ensureConfiguredSheetPolicy_(
        spreadsheet.getId(),
        sheet,
        definition,
        metadata,
        buildOptions.batchContext,
      );
      return sheet;
    }

    const requests = buildConfiguredSheet(sheet, definition, {
      created,
      sheetAlreadyCreated: Boolean(sheet),
      forceReconcile: buildOptions.forceReconcile === true,
      seedConfig: buildOptions.seedConfig === true,
      seedSampleData: buildOptions.seedSampleData !== false,
      spreadsheetId: spreadsheet.getId(),
      metadata,
    });

    if (buildOptions.batchContext) {
      buildOptions.batchContext.requests.push(...requests);
    } else if (requests.length > 0) {
      Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheet.getId());
    }

    if (
      !sheet &&
      spreadsheet &&
      typeof spreadsheet.getSheetByName === "function"
    ) {
      sheet = spreadsheet.getSheetByName(definition.name);
    }
    return sheet;
  }

  function buildConfiguredSheet(sheet, definition) {
    const options = arguments[2] || {};

    const getTemplate = SheetUtils.getHeaderTemplate;
    const hexColor = SheetUtils.hexToColor;

    const template = getTemplate(definition.headerTemplate);
    const metadata = options.metadata || {};
    const sheetId = metadata.sheetId;
    const requests = [];

    if (options.created && !options.sheetAlreadyCreated) {
      requests.push({
        addSheet: {
          properties: {
            sheetId,
            title: definition.name,
            index: Math.max(definition.order - 1, 0),
            gridProperties: {
              rowCount: definition.rows,
              columnCount: definition.columns,
            },
            hidden: !definition.visible,
            tabColor: hexColor(definition.tabColor),
          },
        },
      });
    }

    const maxRows = metadata.maxRows || definition.rows;
    const maxColumns = metadata.maxColumns || definition.columns;

    appendDimensionTrimRequests_(
      requests,
      sheetId,
      maxRows,
      maxColumns,
      definition,
      options,
    );
    appendSheetPropertiesRequest_(
      requests,
      sheetId,
      definition,
      metadata.index,
      options.created,
      hexColor,
    );
    appendHeaderRequests_(
      requests,
      sheetId,
      definition,
      template,
      options,
      hexColor,
    );
    appendConfigBodyRequests_(
      requests,
      sheetId,
      definition,
      options.created,
      options,
      hexColor,
      sheet,
    );
    appendCanvasRequests_(
      requests,
      sheetId,
      definition,
      options.created,
      options,
      hexColor,
    );
    appendSeededTableRequests_(
      requests,
      sheetId,
      definition,
      options.created,
      options,
      hexColor,
    );
    appendEngineRequests_(
      requests,
      sheetId,
      definition,
      options.created,
      options,
      hexColor,
    );
    appendFormatRequests_(
      requests,
      sheetId,
      definition,
      template,
      Math.max(maxRows, definition.rows),
    );
    appendColumnWidthRequests_(requests, sheetId, definition, template);
    appendSheetPolicyRequests_(
      requests,
      sheetId,
      definition,
      metadata,
      template,
    );

    return requests;
  }

  function appendCanvasRequests_(
    requests,
    sheetId,
    definition,
    created,
    options,
    hexColor,
  ) {
    // Usamos el literal "canvas" ya que ocultamos los enums en el refactor de SheetCatalog
    if (
      (!created && !options.formatOnly) ||
      definition.bodyTemplate !== "canvas"
    )
      return;

    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: definition.rows,
          startColumnIndex: 0,
          endColumnIndex: definition.columns,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: hexColor(Styles.canvas.background),
          },
        },
        fields: "userEnteredFormat.backgroundColor",
      },
    });

    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: 1 },
        properties: { pixelSize: Styles.canvas.marginWidth },
        fields: "pixelSize",
      },
    });

    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: 1, endIndex: 25 },
        properties: { pixelSize: Styles.canvas.gridWidth },
        fields: "pixelSize",
      },
    });

    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: 25, endIndex: 26 },
        properties: { pixelSize: Styles.canvas.marginWidth },
        fields: "pixelSize",
      },
    });
  }

  function allocateBatchSheetId_(batchContext) {
    const createSheetId = () => Math.floor(Math.random() * 2147483646) + 1;
    let sheetId = createSheetId();
    while (batchContext.usedSheetIds[sheetId]) sheetId = createSheetId();
    batchContext.usedSheetIds[sheetId] = true;
    return sheetId;
  }

  function ensureConfiguredSheetPolicy_(
    spreadsheetId,
    sheet,
    definition,
    metadata,
    batchContext,
  ) {
    const requests = [];
    const hexColor = SheetUtils.hexToColor;
    const getTemplate = SheetUtils.getHeaderTemplate;

    appendSheetPropertiesRequest_(
      requests,
      metadata.sheetId,
      definition,
      metadata.index,
      false,
      hexColor,
    );
    appendSheetPolicyRequests_(
      requests,
      metadata.sheetId,
      definition,
      metadata,
      getTemplate(definition.headerTemplate),
    );

    if (batchContext) batchContext.requests.push(...requests);
    else if (requests.length > 0)
      Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheetId);
  }

  function appendSheetPolicyRequests_(
    requests,
    sheetId,
    definition,
    metadata,
    template,
  ) {
    if (
      template.filter &&
      definition.headers.length > 0 &&
      !metadata.hasFilter
    ) {
      const headers = Array.isArray(definition.headers[0])
        ? definition.headers[definition.headers.length - 1]
        : definition.headers;
      requests.push({
        setBasicFilter: {
          filter: {
            range: {
              sheetId,
              startRowIndex: template.dataStartRow - 2,
              endRowIndex: Math.max(metadata.maxRows, definition.rows),
              startColumnIndex: 0,
              endColumnIndex: headers.length,
            },
          },
        },
      });
    }
  }

  function appendDimensionTrimRequests_(
    requests,
    sheetId,
    maxRows,
    maxColumns,
    definition,
    options = {},
  ) {
    // Las hojas derivadas dimensionan su cuerpo dinámicamente (p. ej. Matriz_Cashflow).
    if (definition.bodyTemplate === "derived") return;

    const opts = options || {};
    const targetColumns = Math.max(definition.columns, 1);
    if (maxColumns > targetColumns && !opts.formatOnly) {
      requests.push({
        deleteDimension: {
          range: {
            sheetId,
            dimension: "COLUMNS",
            startIndex: targetColumns,
            endIndex: maxColumns,
          },
        },
      });
    } else if (maxColumns < targetColumns) {
      requests.push({
        appendDimension: {
          sheetId,
          dimension: "COLUMNS",
          length: targetColumns - maxColumns,
        },
      });
    }
    // En tablas manuales (seededTable), JAMÁS se eliminan filas hacia abajo para no truncar datos reales
    // del usuario que superen la capacidad inicial de 50 filas. Solo se añaden si la hoja tiene menos de 50.
    if (
      definition.bodyTemplate !== "seededTable" &&
      (definition.formats || []).length === 0
    ) {
      let targetRows = Math.max(definition.rows, 1);
      if (
        definition.bodyTemplate === "configuration" &&
        typeof SettingsLayout !== "undefined"
      ) {
        targetRows = Math.max(targetRows, SettingsLayout.length + 5);
      } else if (
        definition.bodyTemplate === "engine" &&
        typeof Engine !== "undefined" &&
        Engine.metrics
      ) {
        targetRows = Math.max(targetRows, Engine.metrics.length + 5);
      }

      if (maxRows > targetRows && !opts.formatOnly) {
        requests.push({
          deleteDimension: {
            range: {
              sheetId,
              dimension: "ROWS",
              startIndex: targetRows,
              endIndex: maxRows,
            },
          },
        });
      } else if (maxRows < targetRows) {
        requests.push({
          appendDimension: {
            sheetId,
            dimension: "ROWS",
            length: targetRows - maxRows,
          },
        });
      }
    } else if (definition.bodyTemplate === "seededTable") {
      const targetRows = Math.max(definition.rows, 1);
      if (maxRows < targetRows) {
        requests.push({
          appendDimension: {
            sheetId,
            dimension: "ROWS",
            length: targetRows - maxRows,
          },
        });
      }
    }
  }

  function appendSheetPropertiesRequest_(
    requests,
    sheetId,
    definition,
    currentIndex,
    created,
    hexColor,
  ) {
    const frozenRows = SheetUtils.getHeaderTemplate(
      definition.headerTemplate,
    ).frozenRows;
    const frozenCols = definition.frozenColumns || 0; // Leer la propiedad

    const properties = {
      index: Math.max(definition.order - 1, 0),
      hidden: !definition.visible,
      gridProperties: {
        frozenRowCount: frozenRows,
        frozenColumnCount: frozenCols, // Inyectarlo en Google Sheets
        hideGridlines: definition.gridlines === true,
      },
      tabColor: hexColor(definition.tabColor),
    };

    // Añadir "gridProperties.frozenColumnCount" al array de campos (fields)
    const fields = [
      "hidden",
      "gridProperties.frozenRowCount",
      "gridProperties.frozenColumnCount",
      "gridProperties.hideGridlines",
      "tabColor",
    ];

    if (created || currentIndex !== properties.index) fields.unshift("index");
    else delete properties.index;

    requests.push({
      updateSheetProperties: {
        properties: Object.assign({ sheetId }, properties),
        fields: fields.join(","),
      },
    });
  }

  function appendHeaderRequests_(
    requests,
    sheetId,
    definition,
    template,
    options,
    hexColor,
  ) {
    if (template.headerRows === 0 || definition.headers.length === 0) return;
    const expected = Array.isArray(definition.headers[0])
      ? definition.headers
      : [definition.headers];

    if (!options.formatOnly) {
      requests.push({
        updateCells: {
          rows: expected.map((row) => ({
            values: row.map((value) => {
              const stringValue = String(value);
              return stringValue.startsWith("=")
                ? { userEnteredValue: { formulaValue: stringValue } }
                : { userEnteredValue: { stringValue } };
            }),
          })),
          fields: "userEnteredValue",
          start: { sheetId, rowIndex: 0, columnIndex: 0 },
        },
      });
    }

    const style = Styles.headers[definition.format] || Styles.headers.default;
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: template.headerRows,
          startColumnIndex: 0,
          endColumnIndex: expected[0].length,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: hexColor(
              template.colorFromTab ? definition.tabColor : style.background,
            ),
            textFormat: {
              foregroundColor: hexColor(style.foreground),
              bold: style.weight === "bold",
            },
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat)",
      },
    });
  }

  function appendConfigBodyRequests_(
    requests,
    sheetId,
    definition,
    created,
    options,
    hexColor,
    sheet,
  ) {
    options = options || {};
    if (
      (!created &&
        !options.seedConfig &&
        !options.forceReconcile &&
        !options.formatOnly) ||
      definition.bodyTemplate !== "configuration"
    )
      return;

    const startRowIndex = 1;
    const layout = SettingsLayout;
    const endRowIndex = startRowIndex + layout.length;
    const wipeEndRow = Math.max(endRowIndex, definition.rows);

    if (!options.formatOnly) {
      // PRESERVACIÓN: al reparar una hoja de Ajustes ya existente (sin siembra explícita),
      // los valores de la columna B introducidos por el usuario se conservan siempre.
      // Se emparejan por etiqueta (columna A) para sobrevivir a reordenaciones del layout.
      const preservedValues =
        !created && !options.seedConfig
          ? readExistingSettingValues_(sheet)
          : null;

      requests.push({
        unmergeCells: {
          range: {
            sheetId,
            startRowIndex,
            endRowIndex: wipeEndRow,
            startColumnIndex: 0,
            endColumnIndex: 3,
          },
        },
      });
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex,
            endRowIndex: wipeEndRow,
            startColumnIndex: 0,
            endColumnIndex: 3,
          },
          cell: {},
          fields: "userEnteredValue,userEnteredFormat,dataValidation",
        },
      });

      requests.push({
        updateCells: {
          rows: layout.map((setting) => ({
            values: buildSettingRowValues_(setting, preservedValues),
          })),
          fields: "userEnteredValue",
          start: { sheetId, rowIndex: startRowIndex, columnIndex: 0 },
        },
      });
    }

    layout.forEach((setting, index) => {
      const rowIndex = startRowIndex + index;
      if (setting.type === "header") {
        if (options.formatOnly) {
          requests.push({
            unmergeCells: {
              range: {
                sheetId,
                startRowIndex: rowIndex,
                endRowIndex: rowIndex + 1,
                startColumnIndex: 0,
                endColumnIndex: 3,
              },
            },
          });
        }
        requests.push({
          mergeCells: {
            range: {
              sheetId,
              startRowIndex: rowIndex,
              endRowIndex: rowIndex + 1,
              startColumnIndex: 0,
              endColumnIndex: 3,
            },
            mergeType: "MERGE_ALL",
          },
        });
        requests.push({
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: rowIndex,
              endRowIndex: rowIndex + 1,
              startColumnIndex: 0,
              endColumnIndex: 3,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: hexColor(Styles.headers.config.background),
                textFormat: {
                  foregroundColor: hexColor(Styles.headers.config.foreground),
                  bold: true,
                },
              },
            },
            fields: "userEnteredFormat(backgroundColor,textFormat)",
          },
        });
        return;
      }
      const labelStyle = Styles.cells.label;
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: rowIndex,
            endRowIndex: rowIndex + 1,
            startColumnIndex: 0,
            endColumnIndex: 1,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: hexColor(labelStyle.background),
              textFormat: {
                foregroundColor: hexColor(labelStyle.foreground),
                bold: labelStyle.weight === "bold",
                italic: labelStyle.italic === true,
              },
              horizontalAlignment: "RIGHT",
            },
          },
          fields:
            "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
        },
      });

      const inputStyle = Styles.cells.input;
      const valueFormat = {
        backgroundColor: hexColor(inputStyle.background),
        textFormat: {
          foregroundColor: hexColor(inputStyle.foreground),
          bold: inputStyle.weight === "bold",
          italic: inputStyle.italic === true,
        },
      };
      if (setting.format)
        valueFormat.numberFormat = getSettingNumberFormat_(setting.format);

      const valueCell = { userEnteredFormat: valueFormat };
      if (setting.options)
        valueCell.dataValidation = {
          condition: {
            type: "ONE_OF_LIST",
            values: setting.options.map((option) => ({
              userEnteredValue: String(option),
            })),
          },
          strict: true,
          showCustomUi: true,
        };
      // Las celdas de fecha reciben validación de calendario: al pulsarlas se abre el selector nativo.
      else if (setting.format === "date")
        valueCell.dataValidation = {
          condition: { type: "DATE_IS_VALID" },
          strict: true,
          showCustomUi: true,
        };

      const hasValidation = Boolean(valueCell.dataValidation);
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: rowIndex,
            endRowIndex: rowIndex + 1,
            startColumnIndex: 1,
            endColumnIndex: 2,
          },
          cell: valueCell,
          fields: `userEnteredFormat(backgroundColor,textFormat${setting.format ? ",numberFormat" : ""})${hasValidation ? ",dataValidation" : ""}`,
        },
      });

      const descriptionStyle = Styles.cells.description;
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: rowIndex,
            endRowIndex: rowIndex + 1,
            startColumnIndex: 2,
            endColumnIndex: 3,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: hexColor(descriptionStyle.background),
              textFormat: {
                foregroundColor: hexColor(descriptionStyle.foreground),
                bold: descriptionStyle.weight === "bold",
                italic: descriptionStyle.italic === true,
              },
            },
          },
          fields: "userEnteredFormat(backgroundColor,textFormat)",
        },
      });
    });
  }

  function buildTeamFormula_(definition, rowNumber, formulaType) {
    const col = (header) => columnLetter_(definition.headers.indexOf(header));
    const activeInputs = `CONTARA(A${rowNumber}:K${rowNumber};Q${rowNumber}:X${rowNumber})`;
    const gross = `${col("Bruto Mensual")}${rowNumber}`;
    const socialSecurity = `${col("% SS Empresa")}${rowNumber}`;
    const extraCount = `${col("Pagas Extra/Año")}${rowNumber}`;
    const extraAmount = `${col("Importe Paga Extra")}${rowNumber}`;
    const overtimeHours = `${col("Horas Extra/Mes")}${rowNumber}`;
    const overtimeRate = `${col("Precio Hora Extra")}${rowNumber}`;
    const otherCosts = `${col("Otros Costes/Mes")}${rowNumber}`;
    const extraProvision = `${col("Provisión Mensual Pagas Extra")}${rowNumber}`;
    const overtimeCost = `${col("Coste Horas Extra/Mes")}${rowNumber}`;
    const monthlyCost = `${col("Coste Mensual")}${rowNumber}`;
    const weeklyHours = `${col("Horas Semanales")}${rowNumber}`;

    const formulas = {
      cost: `=SI(${activeInputs}=0;"";${gross}*(1+${socialSecurity})+${extraProvision}+${overtimeCost}+${otherCosts})`,
      hourly: `=SI.ERROR(${monthlyCost}/(${weeklyHours}*(433/100));0)`,
      severance: `=SI(${activeInputs}=0;"";((${gross}*12)+(${extraCount}*${extraAmount}))*33/(365*12))`,
      extra: `=SI(${activeInputs}=0;"";${extraCount}*${extraAmount}*(1+${socialSecurity})/12)`,
      overtime: `=SI(${activeInputs}=0;"";${overtimeHours}*${overtimeRate}*(1+${socialSecurity}))`,
    };
    return formulas[formulaType];
  }

  function appendSeededTableRequests_(
    requests,
    sheetId,
    definition,
    created,
    options,
    hexColor,
  ) {
    options = options || {};
    if (
      (!created && !options.forceReconcile && !options.formatOnly) ||
      definition.bodyTemplate !== "seededTable"
    )
      return;
    const reconciliationOnly =
      !created && options.forceReconcile && !options.formatOnly;
    const seeds = MasterSeeds[definition.key] || [];

    const maxRows = Math.max(
      (options && options.metadata && options.metadata.maxRows) ||
        definition.rows,
      definition.rows,
    );
    const dataStartRowIndex = 1;
    const dataEndRowIndex = maxRows;

    // Los VALORES de muestra solo se escriben si la hoja es de NUEVA creación (created === true)
    // y la instalación lo solicitó expresamente (modo demo).
    // Jamás se sobreescriben datos en hojas ya existentes durante reparaciones o reconciliaciones.
    if (
      created &&
      !options.formatOnly &&
      options.seedSampleData !== false &&
      seeds.length > 0
    ) {
      requests.push({
        updateCells: {
          rows: seeds.map((seed, rowIdx) => ({
            values: seed.map((value) => {
              const sheetRow = rowIdx + 2;
              if (value === "[FORMULA]") {
                // Letras derivadas del catálogo: la fórmula sobrevive a reordenaciones de columnas
                const baseCol = columnLetter_(
                  definition.headers.indexOf("Importe Base"),
                );
                const ivaCol = columnLetter_(
                  definition.headers.indexOf("% IVA"),
                );
                const retCol = columnLetter_(
                  definition.headers.indexOf("% Ret. IRPF"),
                );
                return {
                  userEnteredValue: {
                    formulaValue: `=${baseCol}${sheetRow}*(1+${ivaCol}${sheetRow}-${retCol}${sheetRow})`,
                  },
                };
              }
              if (value === "[FORMULA_COSTE]") {
                return {
                  userEnteredValue: {
                    formulaValue: buildTeamFormula_(
                      definition,
                      sheetRow,
                      "cost",
                    ),
                  },
                };
              }
              if (value === "[FORMULA_HORA]") {
                return {
                  userEnteredValue: {
                    formulaValue: buildTeamFormula_(
                      definition,
                      sheetRow,
                      "hourly",
                    ),
                  },
                };
              }
              if (value === "[FORMULA_PROVISION]") {
                return {
                  userEnteredValue: {
                    formulaValue: buildTeamFormula_(
                      definition,
                      sheetRow,
                      "severance",
                    ),
                  },
                };
              }
              if (value === "[FORMULA_EXTRA]") {
                return {
                  userEnteredValue: {
                    formulaValue: buildTeamFormula_(
                      definition,
                      sheetRow,
                      "extra",
                    ),
                  },
                };
              }
              if (value === "[FORMULA_HORAS_EXTRA]") {
                return {
                  userEnteredValue: {
                    formulaValue: buildTeamFormula_(
                      definition,
                      sheetRow,
                      "overtime",
                    ),
                  },
                };
              }
              if (value === "[FORMULA_INVENTARIO]") {
                const valorCol = columnLetter_(
                  definition.headers.indexOf("Valor Contable"),
                );
                const ajusteCol = columnLetter_(
                  definition.headers.indexOf("Ajuste"),
                );
                return {
                  userEnteredValue: {
                    formulaValue: `=${valorCol}${sheetRow}+${ajusteCol}${sheetRow}`,
                  },
                };
              }
              if (typeof value === "number")
                return { userEnteredValue: { numberValue: value } };
              // Las semillas con fecha "dd/mm/aaaa" se escriben como fecha real (número de serie),
              // no como texto: así el formato de fecha aplica y el calendario funciona.
              if (
                typeof value === "string" &&
                /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(value)
              ) {
                const [day, month, year] = value.split("/").map(Number);
                return {
                  userEnteredValue: {
                    numberValue: toSheetsSerialDate_(year, month, day),
                  },
                };
              }
              return { userEnteredValue: { stringValue: String(value) } };
            }),
          })),
          fields: "userEnteredValue",
          start: { sheetId, rowIndex: dataStartRowIndex, columnIndex: 0 },
        },
      });
    }

    // Importe Total es una columna calculada del sistema, no un dato demo.
    // Se instala y repara en todas las filas, manteniendo vacías las filas sin datos.
    if (
      !options.formatOnly &&
      (definition.key === "fixed_expenses" ||
        definition.key === "recurring_income")
    ) {
      const totalColumnIndex = definition.headers.indexOf("Importe Total");
      const baseColumn = columnLetter_(
        definition.headers.indexOf("Importe Base"),
      );
      const taxColumn = columnLetter_(definition.headers.indexOf("% IVA"));
      const withholdingColumn = columnLetter_(
        definition.headers.indexOf("% Ret. IRPF"),
      );
      const firstInputColumn = columnLetter_(
        definition.headers.indexOf("Activo"),
      );
      const lastInputColumn = columnLetter_(
        definition.headers.indexOf("% Ret. IRPF"),
      );
      const firstDataRow = dataStartRowIndex + 1;

      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: dataStartRowIndex,
            endRowIndex: dataEndRowIndex,
            startColumnIndex: totalColumnIndex,
            endColumnIndex: totalColumnIndex + 1,
          },
          cell: {
            userEnteredValue: {
              formulaValue: `=SI(CONTARA(${firstInputColumn}${firstDataRow}:${lastInputColumn}${firstDataRow})=0;"";${baseColumn}${firstDataRow}*(1+${taxColumn}${firstDataRow}-${withholdingColumn}${firstDataRow}))`,
            },
          },
          fields: "userEnteredValue",
        },
      });
    }

    if (!options.formatOnly && definition.key === "team") {
      const firstDataRow = dataStartRowIndex + 1;
      [
        { header: "Coste Mensual", formulaType: "cost" },
        { header: "Coste por Hora", formulaType: "hourly" },
        { header: "Provisión Despido", formulaType: "severance" },
        { header: "Provisión Mensual Pagas Extra", formulaType: "extra" },
        { header: "Coste Horas Extra/Mes", formulaType: "overtime" },
      ].forEach((calculated) => {
        const columnIndex = definition.headers.indexOf(calculated.header);
        requests.push({
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: dataStartRowIndex,
              endRowIndex: dataEndRowIndex,
              startColumnIndex: columnIndex,
              endColumnIndex: columnIndex + 1,
            },
            cell: {
              userEnteredValue: {
                formulaValue: buildTeamFormula_(
                  definition,
                  firstDataRow,
                  calculated.formulaType,
                ),
              },
            },
            fields: "userEnteredValue",
          },
        });
      });
    }

    const inputStyle = Styles.cells.input;

    // 1. Aplicamos SOLO el formato de texto (sin color de fondo amarillo)
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: dataStartRowIndex,
          endRowIndex: dataEndRowIndex,
          startColumnIndex: 0,
          endColumnIndex: definition.columns,
        },
        cell: {
          userEnteredFormat: {
            textFormat: {
              foregroundColor: hexColor(inputStyle.foreground),
              bold: inputStyle.weight === "bold",
              italic: inputStyle.italic === true,
            },
          },
        },
        fields: "userEnteredFormat(textFormat)", // Importante: hemos quitado el backgroundColor
      },
    });

    // 2. NUEVO: Instrucción nativa para crear Colores Alternos
    if (!reconciliationOnly) {
      requests.push({
        addBanding: {
          bandedRange: {
            range: {
              sheetId,
              startRowIndex: dataStartRowIndex,
              endRowIndex: dataEndRowIndex,
              startColumnIndex: 0,
              endColumnIndex: definition.columns,
            },
            rowProperties: {
              firstBandColor: hexColor(Styles.palette.neutral.surface), // Fila 1: Blanco
              secondBandColor: hexColor(Styles.palette.neutral.surfaceAlt), // Fila 2: Gris muy claro
            },
          },
        },
      });
    }

    const lockedColumns =
      definition.key === "fixed_expenses" ||
      definition.key === "recurring_income"
        ? [definition.headers.indexOf("Importe Total")]
        : definition.key === "team"
          ? [
              "Coste Mensual",
              "Coste por Hora",
              "Provisión Despido",
              "Provisión Mensual Pagas Extra",
              "Coste Horas Extra/Mes",
            ].map((header) => definition.headers.indexOf(header))
          : definition.key === "inventory"
            ? [definition.headers.indexOf("Valor Final")]
            : [];
    const lockedStyle = Styles.cells.description;

    // 3. Columna K: Aplicamos el texto gris/cursiva, pero NO le ponemos fondo blanco para que las filas alternas sigan viéndose perfectas.
    lockedColumns.forEach((columnIndex) =>
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: dataStartRowIndex,
            endRowIndex: dataEndRowIndex,
            startColumnIndex: columnIndex,
            endColumnIndex: columnIndex + 1,
          },
          cell: {
            userEnteredFormat: {
              textFormat: {
                foregroundColor: hexColor(lockedStyle.foreground),
                bold: lockedStyle.weight === "bold",
                italic: lockedStyle.italic === true,
              },
            },
          },
          fields: "userEnteredFormat(textFormat)", // Importante: hemos quitado el backgroundColor
        },
      }),
    );

    if (
      definition.key === "fixed_expenses" ||
      definition.key === "recurring_income"
    ) {
      [
        {
          columnIndex: definition.headers.indexOf("Importe Base"),
          format: "currency",
        },
        {
          columnIndex: definition.headers.indexOf("Importe Total"),
          format: "currency",
        },
        {
          columnIndex: definition.headers.indexOf("% IVA"),
          format: "percentage",
        },
        {
          columnIndex: definition.headers.indexOf("% Ret. IRPF"),
          format: "percentage",
        },
      ].forEach((item) =>
        appendSeededFormatRequest_(
          requests,
          sheetId,
          dataStartRowIndex,
          dataEndRowIndex,
          item.columnIndex,
          item.format,
        ),
      );
    }

    const dateColumns =
      { team: [6, 7], balance_adjustments: [0], inventory: [0] }[
        definition.key
      ] || [];
    const currencyColumns =
      {
        banks: [4, 5],
        team: [8, 10, 11, 12, 14, 17, 22, 23, 24, 25],
        balance_adjustments: [6],
        inventory: [1, 2, 3],
      }[definition.key] || [];
    const percentageColumns = definition.key === "team" ? [9] : [];
    const numberColumns = definition.key === "team" ? [5, 13, 16, 21] : [];

    dateColumns.forEach((columnIndex) => {
      appendSeededFormatRequest_(
        requests,
        sheetId,
        dataStartRowIndex,
        dataEndRowIndex,
        columnIndex,
        "date",
      );
      // Selector de calendario también en las fechas de las tablas maestras (Equipo, Ajustes de Saldo, Inventario)
      appendDateValidationRequest_(
        requests,
        sheetId,
        dataStartRowIndex,
        dataEndRowIndex,
        columnIndex,
      );
    });
    currencyColumns.forEach((columnIndex) =>
      appendSeededFormatRequest_(
        requests,
        sheetId,
        dataStartRowIndex,
        dataEndRowIndex,
        columnIndex,
        "currency",
      ),
    );
    percentageColumns.forEach((columnIndex) =>
      appendSeededFormatRequest_(
        requests,
        sheetId,
        dataStartRowIndex,
        dataEndRowIndex,
        columnIndex,
        "percentage",
      ),
    );
    numberColumns.forEach((columnIndex) =>
      appendSeededFormatRequest_(
        requests,
        sheetId,
        dataStartRowIndex,
        dataEndRowIndex,
        columnIndex,
        "number",
      ),
    );

    // Integridad de datos: columnas cuyo texto exacto alimenta fórmulas SUMIFS/SUMPRODUCT del Engine
    // (Activo, Periodicidad, Mes 1er Cargo, Tipo de Flujo). Un error de tecleo aquí anularía en silencio
    // esa fila en FCO/FCI/FCF/RUNWAY/Matriz_Cashflow, así que se restringen con desplegable en cualquier
    // hoja que declare esa cabecera.
    const RESTRICTED_COLUMN_OPTIONS = Object.freeze({
      Activo: ["SÍ", "NO"],
      Periodicidad: SystemDefinitions.valueCatalogs.periodicities,
      "Mes 1er Cargo": [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
      ],
      "Tipo de Flujo": ["Operativo", "Inversión", "Financiación"],
      // Tipo de cuenta de tesorería (hoja Bancos): alimenta el filtro de saldos del Engine
      Tipo: [
        "Cuenta Bancaria",
        "Caja Física",
        "Tarjeta de Crédito",
        "Pasarela de Pago",
        "Depósito / Ahorro",
        "Otro",
      ],
      // Contratación (hoja Equipo): alimentan el cómputo de nóminas vigentes y proyecciones
      "Tipo de Contrato": [
        "Indefinido",
        "Temporal",
        "Formación / Prácticas",
        "Fijo Discontinuo",
        "Autónomo / Mercantil",
        "Otro",
      ],
      "Tipo de Jornada": ["Completa", "Parcial", "Por Horas"],
      "Pagas Prorrateadas": ["SÍ", "NO"],
      "Mes Paga Extra 1": [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
      ],
      "Mes Paga Extra 2": [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
      ],
      // Método de valoración de existencias (hoja Inventario)
      Método: ["PMP", "FIFO", "LIFO", "Precio Estándar", "Otro"],
      // Catálogo compartido para salidas y entradas recurrentes
      "Forma de Pago": SystemDefinitions.valueCatalogs.paymentMethods,
      "Forma de Cobro": SystemDefinitions.valueCatalogs.paymentMethods,
    });

    Object.keys(RESTRICTED_COLUMN_OPTIONS).forEach((headerName) => {
      const columnIndex = definition.headers.indexOf(headerName);
      if (columnIndex === -1) return;
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: dataStartRowIndex,
            endRowIndex: dataEndRowIndex,
            startColumnIndex: columnIndex,
            endColumnIndex: columnIndex + 1,
          },
          cell: {
            dataValidation: {
              condition: {
                type: "ONE_OF_LIST",
                values: RESTRICTED_COLUMN_OPTIONS[headerName].map((option) => ({
                  userEnteredValue: option,
                })),
              },
              strict: true,
              showCustomUi: true,
            },
          },
          fields: "dataValidation",
        },
      });
    });

    // Categoría: desplegable orientativo (no estricto) para homogeneizar la clasificación.
    // El usuario puede seguir escribiendo categorías propias sin que se rechacen.
    const SUGGESTED_FIXED_EXPENSE_CATEGORIES = [
      "Aprovisionamientos y Compras",
      "Seguridad Social y Cuota de Autónomos",
      "Gastos de Personal",
      "Suscripciones y Software (SaaS)",
      "Arrendamientos y Cánones",
      "Servicios de Profesionales Independientes",
      "Suministros",
      "Tributos e Impuestos",
      "Primas de Seguros",
      "Reparaciones y Conservación",
      "Transportes y Fletes",
      "Publicidad y Relaciones Públicas",
      "Dietas y Desplazamientos",
      "Material de Oficina",
      "Gastos Financieros y Bancarios",
      "Inversiones y Amortizaciones",
      "Otros Servicios Exteriores",
    ];
    const SUGGESTED_RECURRING_INCOME_CATEGORIES = [
      "Suscripciones",
      "Contratos de Mantenimiento",
      "Membresías",
      "Comisiones",
      "Consumo Medio",
      "Ventas Recurrentes",
      "Cuotas Periódicas",
      "Servicios Recurrentes",
      "Licencias",
      "Otros Ingresos Recurrentes",
    ];
    const SUGGESTED_ADJUSTMENT_CATEGORIES = [
      "Aportación de Socios",
      "Retirada / Dividendos",
      "Préstamo Recibido",
      "Amortización de Préstamo",
      "Traspaso Interno",
      "Corrección / Regularización",
      "Otro",
    ];
    const categoryOptionsByKey = {
      fixed_expenses: SUGGESTED_FIXED_EXPENSE_CATEGORIES,
      recurring_income: SUGGESTED_RECURRING_INCOME_CATEGORIES,
      balance_adjustments: SUGGESTED_ADJUSTMENT_CATEGORIES,
    };
    const categoryOptions = categoryOptionsByKey[definition.key];
    const categoryColumnIndex = categoryOptions
      ? definition.headers.indexOf("Categoría")
      : -1;
    if (categoryColumnIndex !== -1) {
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: dataStartRowIndex,
            endRowIndex: dataEndRowIndex,
            startColumnIndex: categoryColumnIndex,
            endColumnIndex: categoryColumnIndex + 1,
          },
          cell: {
            dataValidation: {
              condition: {
                type: "ONE_OF_LIST",
                values: categoryOptions.map((option) => ({
                  userEnteredValue: option,
                })),
              },
              strict: false,
              showCustomUi: true,
            },
          },
          fields: "dataValidation",
        },
      });
    }

    // Uso (hoja Bancos): define para qué se destina cada cuenta de tesorería.
    // Desplegable orientativo (no estricto): admite usos personalizados.
    const SUGGESTED_USES = [
      "Operativo (cobros y pagos)",
      "Reserva / Colchón",
      "Impuestos",
      "Nóminas",
      "Otro",
    ];
    const useColumnIndex =
      definition.key === "banks" ? definition.headers.indexOf("Uso") : -1;
    if (useColumnIndex !== -1) {
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: dataStartRowIndex,
            endRowIndex: dataEndRowIndex,
            startColumnIndex: useColumnIndex,
            endColumnIndex: useColumnIndex + 1,
          },
          cell: {
            dataValidation: {
              condition: {
                type: "ONE_OF_LIST",
                values: SUGGESTED_USES.map((option) => ({
                  userEnteredValue: option,
                })),
              },
              strict: false,
              showCustomUi: true,
            },
          },
          fields: "dataValidation",
        },
      });
    }

    // Departamento (hoja Equipo): desplegable orientativo (no estricto)
    const SUGGESTED_DEPARTMENTS = [
      "Dirección",
      "Administración",
      "Comercial",
      "Producción / Operaciones",
      "Tecnología",
      "Marketing",
      "Otro",
    ];
    const departmentColumnIndex =
      definition.key === "team"
        ? definition.headers.indexOf("Departamento")
        : -1;
    if (departmentColumnIndex !== -1) {
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: dataStartRowIndex,
            endRowIndex: dataEndRowIndex,
            startColumnIndex: departmentColumnIndex,
            endColumnIndex: departmentColumnIndex + 1,
          },
          cell: {
            dataValidation: {
              condition: {
                type: "ONE_OF_LIST",
                values: SUGGESTED_DEPARTMENTS.map((option) => ({
                  userEnteredValue: option,
                })),
              },
              strict: false,
              showCustomUi: true,
            },
          },
          fields: "dataValidation",
        },
      });
    }

    // Ajustes de Saldo: origen/destino del movimiento y semáforo de importes.
    if (definition.key === "balance_adjustments") {
      // Semáforo del Importe: positivo en verde (entra dinero), negativo en rojo (sale dinero)
      const importeColumnIndex = definition.headers.indexOf("Importe");
      if (importeColumnIndex !== -1 && !reconciliationOnly) {
        const trafficLight = Styles.dashboard.trafficLight;
        [
          { type: "NUMBER_GREATER", style: trafficLight.success, ruleIndex: 0 },
          { type: "NUMBER_LESS", style: trafficLight.danger, ruleIndex: 1 },
        ].forEach(({ type, style, ruleIndex }) => {
          requests.push({
            addConditionalFormatRule: {
              rule: {
                ranges: [
                  {
                    sheetId,
                    startRowIndex: dataStartRowIndex,
                    endRowIndex: dataEndRowIndex,
                    startColumnIndex: importeColumnIndex,
                    endColumnIndex: importeColumnIndex + 1,
                  },
                ],
                booleanRule: {
                  condition: { type, values: [{ userEnteredValue: "0" }] },
                  format: {
                    backgroundColor: hexColor(style.background),
                    textFormat: {
                      foregroundColor: hexColor(style.foreground),
                      bold: true,
                    },
                  },
                },
              },
              index: ruleIndex,
            },
          });
        });
      }
    }
    // NUEVO: Formato condicional para la columna "Activo" (SÍ / NO)
    const activoColumnIndex = definition.headers.indexOf("Activo");
    if (activoColumnIndex !== -1 && !reconciliationOnly) {
      // Regla para "SÍ" (Fondo verde claro, texto verde oscuro)
      requests.push({
        addConditionalFormatRule: {
          rule: {
            ranges: [
              {
                sheetId,
                startRowIndex: dataStartRowIndex,
                endRowIndex: dataEndRowIndex,
                startColumnIndex: activoColumnIndex,
                endColumnIndex: activoColumnIndex + 1,
              },
            ],
            booleanRule: {
              condition: {
                type: "TEXT_EQ",
                values: [{ userEnteredValue: "SÍ" }],
              },
              format: {
                backgroundColor: hexColor(
                  Styles.dashboard.trafficLight.success.background,
                ),
                textFormat: {
                  foregroundColor: hexColor(
                    Styles.dashboard.trafficLight.success.foreground,
                  ),
                  bold: true,
                },
              },
            },
          },
          index: 0,
        },
      });

      // Regla para "NO" (Fondo rojo claro, texto rojo oscuro)
      requests.push({
        addConditionalFormatRule: {
          rule: {
            ranges: [
              {
                sheetId,
                startRowIndex: dataStartRowIndex,
                endRowIndex: dataEndRowIndex,
                startColumnIndex: activoColumnIndex,
                endColumnIndex: activoColumnIndex + 1,
              },
            ],
            booleanRule: {
              condition: {
                type: "TEXT_EQ",
                values: [{ userEnteredValue: "NO" }],
              },
              format: {
                backgroundColor: hexColor(
                  Styles.dashboard.trafficLight.danger.background,
                ),
                textFormat: {
                  foregroundColor: hexColor(
                    Styles.dashboard.trafficLight.danger.foreground,
                  ),
                  bold: true,
                },
              },
            },
          },
          index: 1,
        },
      });
    }
  }

  function appendSeededFormatRequest_(
    requests,
    sheetId,
    startRowIndex,
    endRowIndex,
    columnIndex,
    format,
  ) {
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex,
          endRowIndex,
          startColumnIndex: columnIndex,
          endColumnIndex: columnIndex + 1,
        },
        cell: {
          userEnteredFormat: { numberFormat: getSettingNumberFormat_(format) },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    });
  }

  function applyRelationalValidations(spreadsheet) {
    let ss =
      spreadsheet ||
      (typeof SpreadsheetApp !== "undefined" &&
      typeof SpreadsheetApp.getActiveSpreadsheet === "function"
        ? SpreadsheetApp.getActiveSpreadsheet()
        : null);

    if (
      ss &&
      typeof SpreadsheetApp !== "undefined" &&
      typeof SpreadsheetApp.openById === "function" &&
      typeof ss.getId === "function"
    ) {
      try {
        const freshSs = SpreadsheetApp.openById(ss.getId());
        if (freshSs) ss = freshSs;
      } catch (e) {}
    }

    const banksDefinition = SystemDefinitions.getSystemSheetByKey("banks");
    let banksSheet =
      ss && typeof ss.getSheetByName === "function"
        ? ss.getSheetByName(banksDefinition.name)
        : null;

    if (!banksSheet && ss && typeof ensureSystemSheet === "function") {
      try {
        banksSheet = ensureSystemSheet(banksDefinition, ss);
      } catch (e) {
        if (typeof ss.getSheetByName === "function") {
          banksSheet = ss.getSheetByName(banksDefinition.name);
        }
      }
    }

    if (!banksSheet)
      throw new Error(
        `No existe la hoja requerida para validaciones: ${banksDefinition.name}.`,
      );

    const bankNameColumn = banksDefinition.headers.indexOf("Nombre") + 1;
    const bankNames = banksSheet.getRange(
      2,
      bankNameColumn,
      Math.max(banksSheet.getMaxRows() - 1, 1),
      1,
    );
    [
      {
        key: "fixed_expenses",
        headers: ["Cuenta Bancaria"],
        allowInvalid: false,
      },
      {
        key: "recurring_income",
        headers: ["Cuenta Bancaria"],
        allowInvalid: false,
      },
      {
        key: "balance_adjustments",
        headers: ["Cuenta Origen", "Cuenta Destino"],
        allowInvalid: true,
      },
    ].forEach((target) => {
      const definition = SystemDefinitions.getSystemSheetByKey(target.key);
      let sheet =
        ss && typeof ss.getSheetByName === "function"
          ? ss.getSheetByName(definition.name)
          : null;

      if (!sheet && ss && typeof ensureSystemSheet === "function") {
        try {
          sheet = ensureSystemSheet(definition, ss);
        } catch (e) {
          if (typeof ss.getSheetByName === "function") {
            sheet = ss.getSheetByName(definition.name);
          }
        }
      }

      if (!sheet)
        throw new Error(
          `No existe la hoja requerida para validaciones: ${definition.name}.`,
        );

      const validation = SpreadsheetApp.newDataValidation()
        .requireValueInRange(bankNames, true)
        .setAllowInvalid(target.allowInvalid)
        .build();
      const rowCount = Math.max(sheet.getMaxRows() - 1, 1);
      target.headers.forEach((header) => {
        const column = definition.headers.indexOf(header) + 1;
        sheet.getRange(2, column, rowCount, 1).setDataValidation(validation);
      });
    });

    const teamDefinition = SystemDefinitions.getSystemSheetByKey("team");
    let teamSheet =
      ss && typeof ss.getSheetByName === "function"
        ? ss.getSheetByName(teamDefinition.name)
        : null;

    if (!teamSheet && ss && typeof ensureSystemSheet === "function") {
      try {
        teamSheet = ensureSystemSheet(teamDefinition, ss);
      } catch (e) {
        if (typeof ss.getSheetByName === "function") {
          teamSheet = ss.getSheetByName(teamDefinition.name);
        }
      }
    }

    if (!teamSheet)
      throw new Error(
        `No existe la hoja requerida para validaciones: ${teamDefinition.name}.`,
      );

    const extraPaymentsColumn =
      teamDefinition.headers.indexOf("Pagas Extra/Año") + 1;
    const teamRowCount = Math.max(teamSheet.getMaxRows() - 1, 1);
    const extraPaymentsRange = teamSheet.getRange(
      2,
      extraPaymentsColumn,
      teamRowCount,
      1,
    );
    const currentValues = extraPaymentsRange.getValues();
    let normalized = false;
    const normalizedValues = currentValues.map((row) => {
      const value = row[0];
      if (typeof value !== "number" || ![0, 1, 2].includes(value))
        return [value];
      normalized = true;
      return [String(value)];
    });
    if (normalized) extraPaymentsRange.setValues(normalizedValues);

    const extraPaymentsValidation = SpreadsheetApp.newDataValidation()
      .requireValueInList(["0", "1", "2"], true)
      .setAllowInvalid(false)
      .build();
    extraPaymentsRange.setDataValidation(extraPaymentsValidation);
  }

  function appendEngineRequests_(
    requests,
    sheetId,
    definition,
    created,
    options,
    hexColor,
  ) {
    if (
      (!created &&
        (!options || (!options.forceReconcile && !options.formatOnly))) ||
      definition.bodyTemplate !== "engine"
    )
      return;

    const metrics = Engine.metrics;

    if (!options.formatOnly) {
      requests.push({
        updateCells: {
          rows: metrics.map((metric) => ({
            values: [
              { userEnteredValue: { stringValue: metric.id } },
              { userEnteredValue: { stringValue: metric.label } },
              { userEnteredValue: { stringValue: "" } },
              { userEnteredValue: { stringValue: metric.notas || "" } },
            ],
          })),
          fields: "userEnteredValue",
          start: { sheetId, rowIndex: 1, columnIndex: 0 },
        },
      });
    }

    const labelStyle = Styles.cells.label;
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1 + metrics.length,
          startColumnIndex: 0,
          endColumnIndex: 2,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: hexColor(labelStyle.background),
            textFormat: {
              foregroundColor: hexColor(labelStyle.foreground),
              bold: labelStyle.weight === "bold",
              italic: labelStyle.italic === true,
            },
            horizontalAlignment: "LEFT",
          },
        },
        fields:
          "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
      },
    });

    const valueStyle = Styles.cells.description;
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 1,
          endRowIndex: 1 + metrics.length,
          startColumnIndex: 2,
          endColumnIndex: 3,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: hexColor(valueStyle.background),
            textFormat: {
              foregroundColor: hexColor(valueStyle.foreground),
              bold: valueStyle.weight === "bold",
              italic: valueStyle.italic === true,
            },
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat)",
      },
    });

    metrics.forEach((metric, index) =>
      requests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: index + 1,
            endRowIndex: index + 2,
            startColumnIndex: 2,
            endColumnIndex: 3,
          },
          cell: {
            userEnteredFormat: {
              numberFormat: getSettingNumberFormat_(metric.format),
            },
          },
          fields: "userEnteredFormat.numberFormat",
        },
      }),
    );

    // Se ha eliminado toda la lógica conflictiva de Rangos con Nombre de la API avanzada.
    // Ahora los rangos se crearán de forma segura y nativa en 41_Core.js
  }

  /** Convierte una fecha (año, mes 1-12, día) al número de serie de Google Sheets (época 30/12/1899). */
  function toSheetsSerialDate_(year, month, day) {
    return Math.round(
      (Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86400000,
    );
  }

  /** Valida una columna/rango como fecha: al pulsar la celda aparece el selector de calendario nativo. */
  function appendDateValidationRequest_(
    requests,
    sheetId,
    startRowIndex,
    endRowIndex,
    columnIndex,
  ) {
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex,
          endRowIndex,
          startColumnIndex: columnIndex,
          endColumnIndex: columnIndex + 1,
        },
        cell: {
          dataValidation: {
            condition: { type: "DATE_IS_VALID" },
            strict: true,
            showCustomUi: true,
          },
        },
        fields: "dataValidation",
      },
    });
  }

  /**
   * Lee los valores actuales de la hoja de Ajustes indexados por su etiqueta (columna A).
   * Devuelve null si la hoja no es legible o está vacía.
   */
  function readExistingSettingValues_(sheet) {
    if (!sheet || typeof sheet.getRange !== "function") return null;
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return null;

    const valuesByLabel = {};
    sheet
      .getRange(2, 1, lastRow - 1, 2)
      .getValues()
      .forEach(([label, value]) => {
        if (label !== "" && label != null && value !== "" && value != null) {
          valuesByLabel[String(label)] = value;
        }
      });
    return valuesByLabel;
  }

  function buildSettingRowValues_(setting, preservedValues) {
    if (setting.type === "header")
      return [{ userEnteredValue: { stringValue: setting.label } }, {}, {}];

    // Si existe un valor previo del usuario para esta etiqueta, prevalece sobre el valor por defecto.
    const preserved = preservedValues
      ? preservedValues[setting.label]
      : undefined;
    let rawValue = preserved !== undefined ? preserved : setting.defaultValue;

    // AUTOCURACIÓN: fechas guardadas como texto (ej. "Mon Mar 15 2021 00:00:00 GMT+0100...")
    // se reconvierten a fecha real para que la celda vuelva a ser seleccionable con el calendario.
    if (setting.format === "date" && typeof rawValue === "string") {
      const parsed = new Date(rawValue);
      if (!isNaN(parsed.getTime())) rawValue = parsed;
    }

    // Las fechas se escriben como número de serie de Sheets: con el formato "date" de la celda
    // se muestran como dd/mm/yyyy y el usuario puede editarlas con el selector de calendario.
    const value =
      rawValue instanceof Date
        ? {
            numberValue: toSheetsSerialDate_(
              rawValue.getFullYear(),
              rawValue.getMonth() + 1,
              rawValue.getDate(),
            ),
          }
        : typeof rawValue === "number"
          ? { numberValue: rawValue }
          : { stringValue: String(rawValue) };
    return [
      { userEnteredValue: { stringValue: setting.label } },
      { userEnteredValue: value },
      { userEnteredValue: { stringValue: setting.description || "" } },
    ];
  }

  // Nota: la implementación canónica vive en SheetUtils (15_SheetUtils.js) para evitar duplicación.
  function getSettingNumberFormat_(format, symbol) {
    return SheetUtils.getSettingNumberFormat(format, symbol);
  }

  /**
   * BUILDER (regla de negocio: "qué" formatear): resuelve, para cada columna con datos,
   * qué formato numérico le corresponde según el catálogo declarativo de la hoja.
   * No conoce la Sheets API: solo devuelve intenciones { column, numberFormat }.
   */
  function resolveDataColumnFormats_(definition) {
    const headers = Array.isArray(definition.headers[0])
      ? definition.headers[definition.headers.length - 1]
      : definition.headers;

    return (definition.formats || []).reduce((resolved, format) => {
      format.headers.forEach((header) => {
        const column = headers.indexOf(header);
        if (column < 0) return;
        resolved.push({
          column,
          numberFormat: {
            type: format.type || "NUMBER",
            pattern: format.pattern,
          },
        });
      });
      return resolved;
    }, []);
  }

  /** PAINTER (presentación: "cómo" aplicarlo): traduce las intenciones resueltas a requests de Sheets API. */
  function appendFormatRequests_(
    requests,
    sheetId,
    definition,
    template,
    maxRows,
  ) {
    resolveDataColumnFormats_(definition).forEach(
      ({ column, numberFormat }) => {
        requests.push({
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: template.dataStartRow - 1,
              endRowIndex: maxRows,
              startColumnIndex: column,
              endColumnIndex: column + 1,
            },
            cell: { userEnteredFormat: { numberFormat } },
            fields: "userEnteredFormat.numberFormat",
          },
        });
        // Las columnas de fecha se validan para que el usuario pueda editar con el calendario nativo.
        if (numberFormat.type === "DATE") {
          appendDateValidationRequest_(
            requests,
            sheetId,
            template.dataStartRow - 1,
            maxRows,
            column,
          );
        }
      },
    );
  }

  function appendColumnWidthRequests_(requests, sheetId, definition, template) {
    if (!definition.headers || definition.headers.length === 0) return;

    const widths = SystemDefinitions.columnWidths[definition.profile] || {};
    const headers = Array.isArray(definition.headers[0])
      ? definition.headers[definition.headers.length - 1]
      : definition.headers;
    const filterPaddingPx = template.filter ? 32 : 0;

    headers.forEach((header, index) => {
      if (!widths[header]) return;
      requests.push({
        updateDimensionProperties: {
          range: {
            sheetId,
            dimension: "COLUMNS",
            startIndex: index,
            endIndex: index + 1,
          },
          properties: { pixelSize: widths[header] + filterPaddingPx },
          fields: "pixelSize",
        },
      });
    });
  }

  // Exponemos únicamente las funciones orquestadoras. Todo el montaje interno queda privado.
  return Object.freeze({
    columnLetter: columnLetter_,
    ensureSystemSheet,
    buildConfiguredSheet,
    applyRelationalValidations,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.VisualCompiler = VisualCompiler;
}
