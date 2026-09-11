/**
 * 42_CashflowMatrix.js
 * Nivel: Aplicación (Cálculo Derivado)
 * Responsabilidad: Construye la matriz anual de Cashflow (enero-diciembre + total)
 * combinando las 5 bases maestras del negocio (Ventas/Compras/Abonos/Gastos, Gastos Fijos,
 * Ingresos Recurentes, Equipo y Ajustes de Saldo) y la persiste en la hoja oculta "Matriz_Cashflow"
 * que consume el widget MATRIX_GRID (52_DashboardLayout.js / 50_Dashboard.js).
 * Patrón: Namespace (IIFE) para aislar la lógica del ámbito global.
 */

const CashflowMatrix = (function () {

  const TOTAL_MONTHS = 12;
  const SPANISH_MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  // --------------------------------------------------------------------------
  // LECTORES: Cada uno conoce únicamente el esquema de su propia hoja.
  // --------------------------------------------------------------------------

  function buildYearMonths_(today) {
    return new Array(TOTAL_MONTHS).fill(null)
      .map((_, monthIndex) => new Date(today.getFullYear(), monthIndex, 1));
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
    if (!sheet || sheet.getLastRow() < 2) return [];
    return sheet.getRange(2, 1, sheet.getLastRow() - 1, 14).getValues();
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
    // Esquema de tesorería: A=Activo, E=Saldo Inicial. Solo suman las cuentas activas.
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
    return values.reduce((sum, row) => sum + (row[0] === "SÍ" ? (Number(row[4]) || 0) : 0), 0);
  }

  /** ¿La partida periódica se cobra/paga en este mes concreto? */
  function isChargeMonth_(periodicidad, mesPrimerCargo, monthDate) {
    if (periodicidad === "Mensual") return true;
    const firstMonthIndex = SPANISH_MONTHS.indexOf(mesPrimerCargo);
    if (firstMonthIndex === -1) return false;
    const diff = (monthDate.getMonth() - firstMonthIndex + 12) % 12;
    if (periodicidad === "Bimestral") return diff % 2 === 0;
    if (periodicidad === "Trimestral") return diff % 3 === 0;
    if (periodicidad === "Anual") return diff === 0;
    return false;
  }

  // Índices de columna de Gastos Fijos / Ingresos Recurentes (esquema declarado en 21_SystemCatalog)
  const MASTER_COLS = Object.freeze({ ACTIVO: 0, CONCEPTO: 1, CATEGORIA: 2, TIPO_FLUJO: 3, PERIODICIDAD: 5, MES_PRIMER_CARGO: 6, IMPORTE_TOTAL: 11 });

  /** Suma mensualizada de Gastos Fijos / Ingresos Recurentes, filtrando por Activo y Tipo de Flujo. */
  function sumFixedByMonth_(rows, months, tipoFlujo) {
    return months.map(monthDate => rows.reduce((sum, row) => {
      if (row[MASTER_COLS.ACTIVO] !== "SÍ") return sum;
      if ((row[MASTER_COLS.TIPO_FLUJO] || "Operativo") !== tipoFlujo) return sum;
      // Sin un año de inicio no es posible saber en qué ejercicio cae un cargo bienal.
      // Se distribuye como equivalente mensual para no inventar un pico de tesorería.
      if (row[MASTER_COLS.PERIODICIDAD] === "Bienal") {
        return sum + (Number(row[MASTER_COLS.IMPORTE_TOTAL]) || 0) / 24;
      }
      if (!isChargeMonth_(row[MASTER_COLS.PERIODICIDAD], row[MASTER_COLS.MES_PRIMER_CARGO], monthDate)) return sum;
      return sum + (Number(row[MASTER_COLS.IMPORTE_TOTAL]) || 0);
    }, 0));
  }

  // Índices de columna de Equipo (esquema declarado en 21_SystemCatalog)
  const TEAM_COLS = Object.freeze({ ACTIVO: 0, NOMBRE: 1, FECHA_ALTA: 6, FECHA_BAJA: 7, COSTE_MENSUAL: 11 });

  /**
   * Coste de nóminas computable en cada mes: alta cumplida y sin baja anterior al mes.
   * Con fecha de baja registrada, las fechas mandan (el histórico se conserva aunque Activo sea "NO");
   * un empleado con Activo "NO" y sin fecha de baja no computa nunca (descartado/borrador).
   */
  function sumTeamByMonth_(rows, months) {
    return months.map(monthDate => {
      const startOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const endOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
      return rows.reduce((sum, row) => {
        const fechaBaja = row[TEAM_COLS.FECHA_BAJA];
        const tieneBaja = fechaBaja instanceof Date;
        if (row[TEAM_COLS.ACTIVO] !== "SÍ" && !tieneBaja) return sum;
        const fechaAlta = row[TEAM_COLS.FECHA_ALTA];
        if (fechaAlta instanceof Date && fechaAlta > endOfMonth) return sum;
        if (tieneBaja && fechaBaja < startOfMonth) return sum;
        return sum + (Number(row[TEAM_COLS.COSTE_MENSUAL]) || 0);
      }, 0);
    });
  }

  // Índices de columna de Ajustes de Saldo (esquema declarado en 21_SystemCatalog)
  const BALANCE_COLS = Object.freeze({ FECHA: 0, CATEGORIA: 2, TIPO_FLUJO: 3, CUENTA_ORIGEN: 4, CUENTA_DESTINO: 5, IMPORTE: 6 });

  /**
   * Movimientos puntuales de Ajustes de Saldo, agrupados por mes exacto y Tipo de Flujo.
   * Los traspasos internos (origen y destino rellenos) no alteran la caja total y se excluyen.
   */
  function sumBalanceByMonth_(rows, months, tipoFlujo, today) {
    return months.map(monthDate => rows.reduce((sum, row) => {
      const fecha = row[BALANCE_COLS.FECHA];
      if (!(fecha instanceof Date)) return sum;
      if (fecha.getFullYear() !== monthDate.getFullYear() || fecha.getMonth() !== monthDate.getMonth()) return sum;
      if (monthDate.getMonth() <= today.getMonth() && fecha > today) return sum;
      if ((row[BALANCE_COLS.TIPO_FLUJO] || "Operativo") !== tipoFlujo) return sum;
      const hasValue = value => value !== "" && value != null;
      if (hasValue(row[BALANCE_COLS.CUENTA_ORIGEN]) && hasValue(row[BALANCE_COLS.CUENTA_DESTINO])) return sum;
      return sum + (Number(row[BALANCE_COLS.IMPORTE]) || 0);
    }, 0));
  }

  /**
   * Separa movimientos reales y previsiones:
   * - Real: documento pagado con fecha de pago hasta hoy.
   * - Previsto: documento pendiente con vencimiento desde el mes siguiente.
   */
  function accumulateTransactions_(rows, monthIndexMap, currentMonthIndex, today, actual, forecast) {
    rows.forEach(row => {
      const total = Number(row[6]) || 0;
      const paymentDate = row[7];
      const dueDate = row[8];
      const isPaid = row[9];

      if (isPaid === "SÍ" && paymentDate instanceof Date && paymentDate <= today) {
        const index = monthIndexMap[monthKey_(paymentDate)];
        if (index !== undefined && index <= currentMonthIndex) actual[index] += total;
      }

      if (isPaid === "SÍ" && paymentDate instanceof Date && paymentDate > today) {
        const paymentIndex = monthIndexMap[monthKey_(paymentDate)];
        if (paymentIndex !== undefined && paymentIndex > currentMonthIndex) forecast[paymentIndex] += total;
      }

      if (isPaid === "NO" && dueDate instanceof Date) {
        if (dueDate.getFullYear() > today.getFullYear()) return;
        const dueIndex = monthIndexMap[monthKey_(dueDate)];
        const forecastIndex = dueIndex !== undefined && dueIndex > currentMonthIndex
          ? dueIndex
          : currentMonthIndex + 1;
        if (forecastIndex < TOTAL_MONTHS) forecast[forecastIndex] += total;
      }
    });
  }

  function sumSeries_() {
    const series = Array.prototype.slice.call(arguments);
    return new Array(TOTAL_MONTHS).fill(0).map((_, i) => series.reduce((sum, serie) => sum + (serie[i] || 0), 0));
  }

  function buildBalanceSeries_(receipts, payments, currentMonthIndex, currentBalance) {
    const netCashflow = receipts.map((value, index) => value + payments[index]);
    const openingBalance = new Array(TOTAL_MONTHS).fill(0);
    const closingBalance = new Array(TOTAL_MONTHS).fill(0);

    closingBalance[currentMonthIndex] = currentBalance;
    openingBalance[currentMonthIndex] = closingBalance[currentMonthIndex] - netCashflow[currentMonthIndex];

    for (let index = currentMonthIndex - 1; index >= 0; index--) {
      closingBalance[index] = openingBalance[index + 1];
      openingBalance[index] = closingBalance[index] - netCashflow[index];
    }
    for (let index = currentMonthIndex + 1; index < TOTAL_MONTHS; index++) {
      openingBalance[index] = closingBalance[index - 1];
      closingBalance[index] = openingBalance[index] + netCashflow[index];
    }

    return { netCashflow, openingBalance, closingBalance };
  }

  /**
   * PÚBLICA: Recalcula la matriz anual y la persiste en "Matriz_Cashflow".
   * Debe llamarse antes de pintar el widget MATRIX_GRID.
   * @param {Spreadsheet} ss Libro activo ya con las hojas del sistema aseguradas.
   */
  function build(ss) {
    const sheet = ss.getSheetByName("Matriz_Cashflow");
    if (!sheet) return;

    // Autocuración: instalaciones previas a esta versión solo reservaban 3 columnas para esta hoja.
    const requiredColumns = TOTAL_MONTHS + 2;
    if (sheet.getMaxColumns() < requiredColumns) sheet.insertColumnsAfter(sheet.getMaxColumns(), requiredColumns - sheet.getMaxColumns());

    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const currentMonthIndex = today.getMonth();
    const months = buildYearMonths_(today);
    const monthIndexMap = indexByMonth_(months);

    const actualReceipts = new Array(TOTAL_MONTHS).fill(0);
    const actualPayments = new Array(TOTAL_MONTHS).fill(0);
    const forecastReceipts = new Array(TOTAL_MONTHS).fill(0);
    const forecastPayments = new Array(TOTAL_MONTHS).fill(0);

    accumulateTransactions_(readTransactionRows_(ss, "Ventas"), monthIndexMap, currentMonthIndex, today, actualReceipts, forecastReceipts);
    accumulateTransactions_(readTransactionRows_(ss, "Abonos"), monthIndexMap, currentMonthIndex, today, actualReceipts, forecastReceipts);
    accumulateTransactions_(readTransactionRows_(ss, "Compras"), monthIndexMap, currentMonthIndex, today, actualPayments, forecastPayments);
    accumulateTransactions_(readTransactionRows_(ss, "Gastos"), monthIndexMap, currentMonthIndex, today, actualPayments, forecastPayments);

    // --- Recurrentes (Gastos Fijos / Ingresos Recurentes), mensualizados por su ciclo real ---
    const fixedExpensesRows = readMasterRows_(ss, "Gastos Fijos", 15, 1);
    const recurringIncomeRows = readMasterRows_(ss, "Ingresos Recurentes", 15, 1);
    const teamRows = readMasterRows_(ss, "Equipo", 16, 1);
    const balanceRows = readMasterRows_(ss, "Ajustes de Saldo", 8, 1);

    const gastosFijosOp = sumFixedByMonth_(fixedExpensesRows, months, "Operativo");
    const gastosFijosInv = sumFixedByMonth_(fixedExpensesRows, months, "Inversión");
    const gastosFijosFin = sumFixedByMonth_(fixedExpensesRows, months, "Financiación");
    const ingresosFijosOp = sumFixedByMonth_(recurringIncomeRows, months, "Operativo");
    const ingresosFijosInv = sumFixedByMonth_(recurringIncomeRows, months, "Inversión");
    const ingresosFijosFin = sumFixedByMonth_(recurringIncomeRows, months, "Financiación");
    const nominas = sumTeamByMonth_(teamRows, months);
    const balanceOp = sumBalanceByMonth_(balanceRows, months, "Operativo", today);
    const balanceInv = sumBalanceByMonth_(balanceRows, months, "Inversión", today);
    const balanceFin = sumBalanceByMonth_(balanceRows, months, "Financiación", today);

    const recurringIncomeTotal = sumSeries_(ingresosFijosOp, ingresosFijosInv, ingresosFijosFin);
    const fixedExpenseTotal = sumSeries_(gastosFijosOp, gastosFijosInv, gastosFijosFin);
    const balanceTotal = sumSeries_(balanceOp, balanceInv, balanceFin);
    const receipts = new Array(TOTAL_MONTHS).fill(0);
    const payments = new Array(TOTAL_MONTHS).fill(0);

    for (let index = 0; index < TOTAL_MONTHS; index++) {
      const isForecastMonth = index > currentMonthIndex;
      const externalInflow = Math.max(0, balanceTotal[index]);
      const externalOutflow = Math.max(0, -balanceTotal[index]);

      receipts[index] = (isForecastMonth ? forecastReceipts[index] + recurringIncomeTotal[index] : actualReceipts[index]) + externalInflow;
      payments[index] = -((isForecastMonth ? forecastPayments[index] + fixedExpenseTotal[index] + nominas[index] : actualPayments[index]) + externalOutflow);
    }

    // El saldo bancario introducido por el usuario es el cierre real del mes actual hasta hoy.
    // Desde ese ancla reconstruimos meses anteriores y proyectamos los siguientes.
    const balances = buildBalanceSeries_(receipts, payments, currentMonthIndex, readBankTotal_(ss));
    const openingBalance = balances.openingBalance;
    const closingBalance = balances.closingBalance;

    const sum = values => values.reduce((total, value) => total + value, 0);

    const matrixRows = [
      ["MATRIX_COBROS"].concat(receipts, sum(receipts)),
      ["MATRIX_PAGOS"].concat(payments, sum(payments)),
      ["MATRIX_SALDO_ANTERIOR"].concat(openingBalance, openingBalance[0]),
      ["MATRIX_SALDO"].concat(closingBalance, closingBalance[TOTAL_MONTHS - 1])
    ];

    sheet.clearContents();
    sheet.getRange(1, 1, matrixRows.length, requiredColumns).setValues(matrixRows);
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
      const concepto = row[MASTER_COLS.CONCEPTO];
      if (concepto === "" || concepto == null) return;
      if (row[MASTER_COLS.TIPO_FLUJO] !== "" && row[MASTER_COLS.TIPO_FLUJO] != null) return; // Ya clasificada manualmente: se respeta.
      const inferido = inferFlowType_(concepto, row[MASTER_COLS.CATEGORIA]);
      row[MASTER_COLS.TIPO_FLUJO] = inferido;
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

  return Object.freeze({
    build,
    classifyFlowTypes,
    isChargeMonth: isChargeMonth_,
    buildBalanceSeries: buildBalanceSeries_
  });
})();
