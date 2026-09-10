/**
 * 42_CashflowMatrix.js
 * Nivel: Aplicación (Cálculo Derivado)
 * Responsabilidad: Construye la matriz mensual de Cashflow (5 meses atrás + actual + 4 futuros)
 * combinando las 5 bases maestras del negocio (Ventas/Compras/Abonos/Gastos, Gastos Fijos,
 * Ingresos Recurentes, Equipo y Ajustes de Saldo) y la persiste en la hoja oculta "Matriz_Cashflow"
 * que consume el widget MATRIX_GRID (52_DashboardLayout.js / 50_Dashboard.js).
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 */

const CashflowMatrix = (function () {

  const PAST_MONTHS = 5;
  const FUTURE_MONTHS = 4;
  const TOTAL_MONTHS = PAST_MONTHS + 1 + FUTURE_MONTHS;
  const CURRENT_INDEX = PAST_MONTHS;
  const SPANISH_MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  // --------------------------------------------------------------------------
  // LECTORES: Cada uno conoce únicamente el esquema de su propia hoja.
  // --------------------------------------------------------------------------

  function buildMonthWindow_() {
    const base = new Date();
    base.setDate(1);
    base.setHours(0, 0, 0, 0);
    base.setMonth(base.getMonth() - PAST_MONTHS);
    const months = [];
    for (let i = 0; i < TOTAL_MONTHS; i++) {
      months.push(new Date(base.getFullYear(), base.getMonth(), 1));
      base.setMonth(base.getMonth() + 1);
    }
    return months;
  }

  function monthKey_(date) {
    return date.getFullYear() * 12 + date.getMonth();
  }

  function indexByMonth_(months) {
    const map = {};
    months.forEach((date, index) => { map[monthKey_(date)] = index; });
    return map;
  }

  function readTransactionRows_(ss, sheetName) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 3) return [];
    return sheet.getRange(3, 1, sheet.getLastRow() - 2, 14).getValues();
  }

  function readMasterRows_(ss, sheetName, columnCount, requiredColumnIndex) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return [];
    return sheet.getRange(2, 1, sheet.getLastRow() - 1, columnCount).getValues()
      .filter(row => row[requiredColumnIndex] !== "" && row[requiredColumnIndex] != null);
  }

  function readBankTotal_(ss) {
    const sheet = ss.getSheetByName("Bancos");
    if (!sheet || sheet.getLastRow() < 2) return 0;
    const values = sheet.getRange(2, 3, sheet.getLastRow() - 1, 1).getValues();
    return values.reduce((sum, row) => sum + (Number(row[0]) || 0), 0);
  }

  /** ¿La partida periódica (Mensual/Trimestral/Anual) se cobra/paga en este mes concreto? */
  function isChargeMonth_(periodicidad, mesPrimerCargo, monthDate) {
    if (periodicidad === "Mensual") return true;
    const firstMonthIndex = SPANISH_MONTHS.indexOf(mesPrimerCargo);
    if (firstMonthIndex === -1) return false;
    const diff = (monthDate.getMonth() - firstMonthIndex + 12) % 12;
    if (periodicidad === "Trimestral") return diff % 3 === 0;
    if (periodicidad === "Anual") return diff === 0;
    if (periodicidad === "Bianual") return diff === 0;
    return false;
  }

  /** Suma mensualizada de Gastos Fijos / Ingresos Recurentes, filtrando por Activo y Tipo de Flujo. */
  function sumFixedByMonth_(rows, months, tipoFlujo) {
    return months.map(monthDate => rows.reduce((sum, row) => {
      if (row[0] !== "SÍ") return sum;
      if ((row[14] || "Operativo") !== tipoFlujo) return sum;
      if (!isChargeMonth_(row[4], row[5], monthDate)) return sum;
      return sum + (Number(row[10]) || 0);
    }, 0));
  }

  /** Coste mensual de nóminas activas a fecha de cierre de cada mes. */
  function sumTeamByMonth_(rows, months) {
    return months.map(monthDate => {
      const endOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
      return rows.reduce((sum, row) => {
        const fechaAlta = row[1];
        if (fechaAlta instanceof Date && fechaAlta > endOfMonth) return sum;
        return sum + (Number(row[4]) || 0);
      }, 0);
    });
  }

  /** Movimientos puntuales de Ajustes de Saldo, agrupados por mes exacto y Tipo de Flujo. */
  function sumBalanceByMonth_(rows, months, tipoFlujo) {
    return months.map(monthDate => rows.reduce((sum, row) => {
      const fecha = row[0];
      if (!(fecha instanceof Date)) return sum;
      if (fecha.getFullYear() !== monthDate.getFullYear() || fecha.getMonth() !== monthDate.getMonth()) return sum;
      if ((row[5] || "Operativo") !== tipoFlujo) return sum;
      return sum + (Number(row[2]) || 0);
    }, 0));
  }

  /** Acumula cobros/pagos reales (por Fecha de pago) y el devengo (por Fecha documento, en Base). */
  function acumularTransacciones_(rows, monthIndexMap, esIngreso, cobrosPagos, devengo) {
    rows.forEach(row => {
      const fechaDoc = row[2];
      const base = Number(row[4]) || 0;
      const total = Number(row[6]) || 0;
      const fechaPago = row[7];
      const pagado = row[9];

      if (pagado === "SÍ" && fechaPago instanceof Date) {
        const idx = monthIndexMap[monthKey_(fechaPago)];
        if (idx !== undefined) cobrosPagos[idx] += total;
      }
      if (fechaDoc instanceof Date) {
        const idx = monthIndexMap[monthKey_(fechaDoc)];
        if (idx !== undefined) devengo[idx] += esIngreso ? base : -base;
      }
    });
  }

  /** Proyecta los meses futuros con la media de los 3 últimos meses reales (2 pasados + actual). */
  function proyectarFuturo_(serie) {
    const ventana = [CURRENT_INDEX - 2, CURRENT_INDEX - 1, CURRENT_INDEX].map(i => serie[i] || 0);
    const media = ventana.reduce((a, b) => a + b, 0) / ventana.length;
    for (let i = CURRENT_INDEX + 1; i < TOTAL_MONTHS; i++) serie[i] = media;
    return serie;
  }

  function sumSeries_() {
    const series = Array.prototype.slice.call(arguments);
    return new Array(TOTAL_MONTHS).fill(0).map((_, i) => series.reduce((sum, serie) => sum + (serie[i] || 0), 0));
  }

  /**
   * PÚBLICA: Recalcula la matriz de 10 meses y la persiste en "Matriz_Cashflow".
   * Debe llamarse antes de pintar el widget MATRIX_GRID.
   * @param {Spreadsheet} ss Libro activo ya con las hojas del sistema aseguradas.
   */
  function build(ss) {
    const sheet = ss.getSheetByName("Matriz_Cashflow");
    if (!sheet) return;

    // Autocuración: instalaciones previas a esta versión solo reservaban 3 columnas para esta hoja.
    const requiredColumns = TOTAL_MONTHS + 1;
    if (sheet.getMaxColumns() < requiredColumns) sheet.insertColumnsAfter(sheet.getMaxColumns(), requiredColumns - sheet.getMaxColumns());

    const months = buildMonthWindow_();
    const monthIndexMap = indexByMonth_(months);

    // --- Transacciones reales (Ventas/Abonos/Compras/Gastos) ---
    const cobrosReal = new Array(TOTAL_MONTHS).fill(0);
    const pagosReal = new Array(TOTAL_MONTHS).fill(0);
    const devengo = new Array(TOTAL_MONTHS).fill(0);

    acumularTransacciones_(readTransactionRows_(ss, "Ventas"), monthIndexMap, true, cobrosReal, devengo);
    acumularTransacciones_(readTransactionRows_(ss, "Abonos"), monthIndexMap, true, cobrosReal, devengo);
    acumularTransacciones_(readTransactionRows_(ss, "Compras"), monthIndexMap, false, pagosReal, devengo);
    acumularTransacciones_(readTransactionRows_(ss, "Gastos"), monthIndexMap, false, pagosReal, devengo);

    proyectarFuturo_(cobrosReal);
    proyectarFuturo_(pagosReal);
    proyectarFuturo_(devengo);

    // --- Recurrentes (Gastos Fijos / Ingresos Recurentes), mensualizados por su ciclo real ---
    const fixedExpensesRows = readMasterRows_(ss, "Gastos Fijos", 15, 1);
    const recurringIncomeRows = readMasterRows_(ss, "Ingresos Recurentes", 15, 1);
    const teamRows = readMasterRows_(ss, "Equipo", 7, 0);
    const balanceRows = readMasterRows_(ss, "Ajustes de Saldo", 6, 1);

    const gastosFijosOp = sumFixedByMonth_(fixedExpensesRows, months, "Operativo");
    const gastosFijosInv = sumFixedByMonth_(fixedExpensesRows, months, "Inversión");
    const gastosFijosFin = sumFixedByMonth_(fixedExpensesRows, months, "Financiación");
    const ingresosFijosOp = sumFixedByMonth_(recurringIncomeRows, months, "Operativo");
    const ingresosFijosInv = sumFixedByMonth_(recurringIncomeRows, months, "Inversión");
    const ingresosFijosFin = sumFixedByMonth_(recurringIncomeRows, months, "Financiación");
    const nominas = sumTeamByMonth_(teamRows, months);
    const balanceOp = sumBalanceByMonth_(balanceRows, months, "Operativo");
    const balanceInv = sumBalanceByMonth_(balanceRows, months, "Inversión");
    const balanceFin = sumBalanceByMonth_(balanceRows, months, "Financiación");

    // --- Flujo por actividad (FCO / FCI / FCF / FCL) ---
    const fco = sumSeries_(cobrosReal, ingresosFijosOp, balanceOp).map((value, i) => value - pagosReal[i] - gastosFijosOp[i] - nominas[i]);
    const fci = sumSeries_(ingresosFijosInv, balanceInv).map((value, i) => value - gastosFijosInv[i]);
    const fcf = sumSeries_(ingresosFijosFin, balanceFin).map((value, i) => value - gastosFijosFin[i]);
    const fcl = fco.map((value, i) => value + fci[i]);
    const netoTotal = sumSeries_(fco, fci, fcf);

    // --- Beneficio devengo total (transacciones + recurrentes del ciclo) ---
    const beneficio = devengo.map((value, i) => value + ingresosFijosOp[i] + ingresosFijosInv[i] + ingresosFijosFin[i] - gastosFijosOp[i] - gastosFijosInv[i] - gastosFijosFin[i] - nominas[i]);

    // --- Saldo acumulado: ancla en el saldo bancario real del mes en curso ---
    const saldo = new Array(TOTAL_MONTHS).fill(0);
    saldo[CURRENT_INDEX] = readBankTotal_(ss);
    for (let i = CURRENT_INDEX - 1; i >= 0; i--) saldo[i] = saldo[i + 1] - netoTotal[i + 1];
    for (let i = CURRENT_INDEX + 1; i < TOTAL_MONTHS; i++) saldo[i] = saldo[i - 1] + netoTotal[i];

    const flujoNeto = cobrosReal.map((value, i) => value - pagosReal[i]);

    const matrixRows = [
      ["MATRIX_COBROS"].concat(cobrosReal),
      ["MATRIX_PAGOS"].concat(pagosReal),
      ["MATRIX_FLUJO_NETO"].concat(flujoNeto),
      ["MATRIX_SALDO"].concat(saldo),
      ["MATRIX_BENEFICIO"].concat(beneficio),
      ["MATRIX_FCO"].concat(fco),
      ["MATRIX_FCI"].concat(fci),
      ["MATRIX_FCF"].concat(fcf),
      ["MATRIX_FCL"].concat(fcl)
    ];

    sheet.clearContents();
    sheet.getRange(1, 1, matrixRows.length, TOTAL_MONTHS + 1).setValues(matrixRows);
  }

  // --------------------------------------------------------------------------
  // CLASIFICADOR AUTOMÁTICO DE "TIPO DE FLUJO" (Gastos Fijos / Ingresos Recurentes)
  // Solo rellena filas que estén en blanco: nunca pisa una clasificación manual.
  // --------------------------------------------------------------------------

  const FLOW_KEYWORDS = Object.freeze({
    "Financiación": ["prestamo", "credito", "leasing", "renting", "hipoteca", "cuota financ", "interes", "amortizacion prestamo", "capital", "aportacion", "socio", "dividendo", "linea de credito", "poliza de credito"],
    "Inversión": ["inversion", "activo fijo", "inmovilizado", "maquinaria", "mobiliario", "vehiculo", "reforma", "obra", "adquisicion", "equipo informatico", "hardware", "licencia perpetua"]
  });

  /** Quita tildes y pasa a minúsculas para comparar texto de forma robusta. */
  function normalizeText_(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function inferFlowType_(concepto, categoria) {
    const text = normalizeText_(concepto) + " " + normalizeText_(categoria);
    const tieneAlguna = (tipo) => FLOW_KEYWORDS[tipo].some(keyword => text.indexOf(keyword) !== -1);
    if (tieneAlguna("Financiación")) return "Financiación";
    if (tieneAlguna("Inversión")) return "Inversión";
    return "Operativo";
  }

  function reclassifySheet_(ss, sheetName) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return { updated: 0, details: [] };

    const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, 15);
    const values = range.getValues();
    const details = [];
    let updated = 0;

    values.forEach(row => {
      const concepto = row[1];
      if (concepto === "" || concepto == null) return;
      if (row[14] !== "" && row[14] != null) return; // Ya clasificada manualmente: se respeta.
      const inferido = inferFlowType_(concepto, row[2]);
      row[14] = inferido;
      updated++;
      details.push(`${concepto} → ${inferido}`);
    });

    if (updated > 0) range.setValues(values);
    return { updated, details };
  }

  /**
   * PÚBLICA: Rellena el "Tipo de Flujo" de las filas en blanco de Gastos Fijos e Ingresos Recurentes
   * infiriéndolo por palabras clave en el Concepto/Categoría. No modifica filas ya clasificadas.
   * @param {Spreadsheet} ss Libro activo.
   * @return {{gastos: {updated:number, details:string[]}, ingresos: {updated:number, details:string[]}}}
   */
  function classifyFlowTypes(ss) {
    const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
    return {
      gastos: reclassifySheet_(spreadsheet, "Gastos Fijos"),
      ingresos: reclassifySheet_(spreadsheet, "Ingresos Recurentes")
    };
  }

  return Object.freeze({ build, classifyFlowTypes });
})();
