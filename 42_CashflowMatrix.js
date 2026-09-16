/**
 * 42_CashflowMatrix.js
 * Nivel: Aplicación (Cálculo Derivado)
 * Responsabilidad: Construye el modelo financiero mensual común que alimenta
 * tesorería, facturación, circulante, costes, inventario y rentabilidad.
 */

const CashflowMatrix = (function () {
  const MIN_HISTORY_MONTHS =
    (typeof CONFIG !== "undefined" &&
      CONFIG.defaults &&
      CONFIG.defaults.syncHistoryMonths) ||
    24;
  const MIN_FORECAST_MONTHS = 12;

  /**
   * Resuelve el nombre dinámico de una hoja desde CONFIG.sheets (conectado a 01_SheetCatalog.js).
   * Elimina magic strings cumpliendo con el principio DRY.
   * @private
   * @param {string} key - Clave canónica del catálogo (ej. "sales", "fixed_expenses", "cashflow_engine").
   * @param {string} fallback - Nombre predeterminado de respaldo.
   * @returns {string}
   */
  function getSheetName_(key, fallback) {
    if (typeof CONFIG !== "undefined" && CONFIG.sheets && CONFIG.sheets[key]) {
      return CONFIG.sheets[key];
    }
    return fallback;
  }
  const METADATA_HEADERS = Object.freeze([
    "ID Métrica",
    "Grupo",
    "Métrica",
    "Escenario",
    "Criterio Temporal",
    "Unidad",
  ]);
  const SPANISH_MONTHS = Object.freeze([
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
  ]);

  const MASTER_COLS = Object.freeze({
    ACTIVO: 0,
    CONCEPTO: 1,
    CATEGORIA: 2,
    TIPO_FLUJO: 3,
    PERIODICIDAD: 5,
    MES_PRIMER_CARGO: 6,
    IMPORTE_TOTAL: 11,
  });
  const TEAM_COLS = Object.freeze({
    ACTIVO: 0,
    HORAS_SEMANALES: 5,
    FECHA_ALTA: 6,
    FECHA_BAJA: 7,
    BRUTO_MENSUAL: 8,
    SS_EMPRESA: 9,
    NETO_MENSUAL: 10,
    COSTE_MENSUAL: 11,
    PROVISION_DESPIDO: 14,
    PAGAS_EXTRA_ANUALES: 16,
    IMPORTE_PAGA_EXTRA: 17,
    PAGAS_PRORRATEADAS: 18,
    MES_PAGA_EXTRA_1: 19,
    MES_PAGA_EXTRA_2: 20,
    HORAS_EXTRA_MES: 21,
    PRECIO_HORA_EXTRA: 22,
    OTROS_COSTES_MES: 23,
  });
  const BALANCE_COLS = Object.freeze({
    FECHA: 0,
    TIPO_FLUJO: 3,
    CUENTA_ORIGEN: 4,
    CUENTA_DESTINO: 5,
    IMPORTE: 6,
  });
  const INVENTORY_COLS = Object.freeze({
    FECHA_CIERRE: 0,
    VALOR_CONTABLE: 1,
    AJUSTE: 2,
    VALOR_FINAL: 3,
  });

  function addMonths_(date, amount) {
    return new Date(date.getFullYear(), date.getMonth() + amount, 1);
  }

  function monthKey_(date) {
    return date.getFullYear() * 12 + date.getMonth();
  }

  function parseDateValue_(value) {
    if (value instanceof Date && !isNaN(value.getTime())) {
      return new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      const milliseconds = Date.UTC(1899, 11, 30) + value * 86400000;
      const parsedSerial = new Date(milliseconds);
      return new Date(
        parsedSerial.getUTCFullYear(),
        parsedSerial.getUTCMonth(),
        parsedSerial.getUTCDate(),
      );
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsedText = new Date(value);
      if (!isNaN(parsedText.getTime()))
        return new Date(
          parsedText.getFullYear(),
          parsedText.getMonth(),
          parsedText.getDate(),
        );
    }
    return null;
  }

  function parseSettingDate_(value) {
    const date = parseDateValue_(value);
    return date ? new Date(date.getFullYear(), date.getMonth(), 1) : null;
  }

  function buildTimeline_(
    today,
    companyCreationDate,
    historyMonths,
    forecastHorizonDays,
  ) {
    const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const configuredHistory = Math.max(
      MIN_HISTORY_MONTHS,
      Math.round(Number(historyMonths) || MIN_HISTORY_MONTHS),
    );
    const earliestAllowed = addMonths_(currentMonth, -(configuredHistory - 1));
    const minimumVisualStart = addMonths_(
      currentMonth,
      -(MIN_HISTORY_MONTHS - 1),
    );
    const activityStart = parseSettingDate_(companyCreationDate);
    const preferredStart =
      activityStart && activityStart < minimumVisualStart
        ? activityStart
        : minimumVisualStart;
    const startMonth =
      preferredStart < earliestAllowed ? earliestAllowed : preferredStart;
    const forecastMonths = Math.max(
      MIN_FORECAST_MONTHS,
      Math.ceil(Math.max(0, Number(forecastHorizonDays) || 0) / (365.25 / 12)),
    );
    const endMonth = addMonths_(currentMonth, forecastMonths);
    const months = [];

    for (
      let month = startMonth;
      month <= endMonth;
      month = addMonths_(month, 1)
    ) {
      months.push(new Date(month.getFullYear(), month.getMonth(), 1));
    }

    const currentMonthIndex = months.findIndex(
      (month) => monthKey_(month) === monthKey_(currentMonth),
    );
    return Object.freeze({
      months,
      currentMonthIndex,
      historicalMonths: currentMonthIndex + 1,
      forecastMonths,
    });
  }

  function indexByMonth_(months) {
    return months.reduce((index, month, position) => {
      index[monthKey_(month)] = position;
      return index;
    }, {});
  }

  function emptySeries_(length) {
    return new Array(length).fill(0);
  }

  function sumSeries_() {
    const series = Array.prototype.slice.call(arguments);
    const length = series.length > 0 ? series[0].length : 0;
    return emptySeries_(length).map((_, index) =>
      series.reduce((total, values) => total + (Number(values[index]) || 0), 0),
    );
  }

  function subtractSeries_(left, right) {
    return left.map(
      (value, index) => (Number(value) || 0) - (Number(right[index]) || 0),
    );
  }

  function negateSeries_(values) {
    return values.map((value) => -(Number(value) || 0));
  }

  function ratioSeries_(numerator, denominator) {
    return numerator.map((value, index) => {
      const divisor = Number(denominator[index]) || 0;
      return divisor === 0 ? 0 : (Number(value) || 0) / divisor;
    });
  }

  function readRows_(ss, sheetName, columnCount, requiredColumnIndex) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return [];
    return sheet
      .getRange(2, 1, sheet.getLastRow() - 1, columnCount)
      .getValues()
      .filter(
        (row) =>
          requiredColumnIndex === undefined ||
          (row[requiredColumnIndex] !== "" && row[requiredColumnIndex] != null),
      );
  }

  function readBankBalances_(ss) {
    const banksSheetName = getSheetName_("banks", "Bancos");
    const activeRows = readRows_(ss, banksSheetName, 6).filter(
      (row) => row[0] === "SÍ",
    );
    const hasValue = (value) =>
      value !== "" && value != null && Number.isFinite(Number(value));
    return {
      opening: activeRows.reduce(
        (total, row) => total + (hasValue(row[4]) ? Number(row[4]) : 0),
        0,
      ),
      current: activeRows.reduce(
        (total, row) => total + (hasValue(row[5]) ? Number(row[5]) : 0),
        0,
      ),
      activeAccounts: activeRows.length,
      openingAccounts: activeRows.filter((row) => hasValue(row[4])).length,
      currentAccounts: activeRows.filter((row) => hasValue(row[5])).length,
    };
  }

  function resolveMonthIndex_(date, monthIndex, firstMonth, lastMonth) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return -1;
    if (date < firstMonth) return -1;
    if (
      date >
      new Date(
        lastMonth.getFullYear(),
        lastMonth.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      )
    )
      return -1;
    const index = monthIndex[monthKey_(date)];
    return index === undefined ? -1 : index;
  }

  function createTransactionBucket_(length) {
    return {
      invoicedBase: emptySeries_(length),
      invoicedTax: emptySeries_(length),
      invoicedTotal: emptySeries_(length),
      documentCount: emptySeries_(length),
      cashActual: emptySeries_(length),
      pendingByDueDate: emptySeries_(length),
      openSnapshot: emptySeries_(length),
      overdueSnapshot: emptySeries_(length),
      notDueSnapshot: emptySeries_(length),
      cashForecast: emptySeries_(length),
    };
  }

  function accumulateTransactions_(rows, timeline, today) {
    const months = timeline.months;
    const monthIndex = indexByMonth_(months);
    const bucket = createTransactionBucket_(months.length);
    const firstMonth = months[0];
    const lastMonth = months[months.length - 1];
    const nextMonthIndex = timeline.currentMonthIndex + 1;
    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );

    rows.forEach((row) => {
      const documentDate = row[2];
      const base = Number(row[4]) || 0;
      const tax = Number(row[5]) || 0;
      const total = Number(row[6]) || 0;
      const paymentDate = row[7];
      const dueDate = row[8];
      const isPaid = row[9];

      const documentIndex = resolveMonthIndex_(
        documentDate,
        monthIndex,
        firstMonth,
        lastMonth,
      );
      if (documentIndex !== -1) {
        bucket.invoicedBase[documentIndex] += base;
        bucket.invoicedTax[documentIndex] += tax;
        bucket.invoicedTotal[documentIndex] += total;
        bucket.documentCount[documentIndex] += 1;
      }

      if (isPaid === "SÍ" && paymentDate instanceof Date) {
        const paymentIndex = resolveMonthIndex_(
          paymentDate,
          monthIndex,
          firstMonth,
          lastMonth,
        );
        if (paymentIndex !== -1 && paymentDate <= today) {
          bucket.cashActual[paymentIndex] += total;
        } else if (paymentIndex >= timeline.currentMonthIndex) {
          bucket.cashForecast[paymentIndex] += total;
        }
      }

      if (isPaid !== "NO") return;

      bucket.openSnapshot[timeline.currentMonthIndex] += total;
      const dueIndex = resolveMonthIndex_(
        dueDate,
        monthIndex,
        firstMonth,
        lastMonth,
      );
      if (dueIndex !== -1) bucket.pendingByDueDate[dueIndex] += total;
      if (dueDate instanceof Date && dueDate < startOfToday) {
        bucket.overdueSnapshot[timeline.currentMonthIndex] += total;
      } else {
        bucket.notDueSnapshot[timeline.currentMonthIndex] += total;
      }

      const forecastIndex =
        dueIndex > timeline.currentMonthIndex ? dueIndex : nextMonthIndex;
      if (forecastIndex >= 0 && forecastIndex < months.length) {
        bucket.cashForecast[forecastIndex] += total;
      }
    });

    return bucket;
  }

  function isChargeMonth_(periodicity, firstChargeMonth, monthDate) {
    if (periodicity === "Mensual") return true;
    const firstMonthIndex = SPANISH_MONTHS.indexOf(firstChargeMonth);
    if (firstMonthIndex === -1) return false;
    const difference = (monthDate.getMonth() - firstMonthIndex + 12) % 12;
    if (periodicity === "Bimestral") return difference % 2 === 0;
    if (periodicity === "Trimestral") return difference % 3 === 0;
    if (periodicity === "Anual") return difference === 0;
    return false;
  }

  function sumRecurringByMonth_(rows, months, flowType) {
    return months.map((month) =>
      rows.reduce((total, row) => {
        if (row[MASTER_COLS.ACTIVO] !== "SÍ") return total;
        if ((row[MASTER_COLS.TIPO_FLUJO] || "Operativo") !== flowType)
          return total;
        const amount = Number(row[MASTER_COLS.IMPORTE_TOTAL]) || 0;
        if (row[MASTER_COLS.PERIODICIDAD] === "Bienal")
          return total + amount / 24;
        return isChargeMonth_(
          row[MASTER_COLS.PERIODICIDAD],
          row[MASTER_COLS.MES_PRIMER_CARGO],
          month,
        )
          ? total + amount
          : total;
      }, 0),
    );
  }

  function isTeamMemberActiveInMonth_(row, month) {
    const startOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
    const endOfMonth = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );
    const startDate = row[TEAM_COLS.FECHA_ALTA];
    const endDate = row[TEAM_COLS.FECHA_BAJA];
    const hasEndDate = endDate instanceof Date && !isNaN(endDate.getTime());

    if (row[TEAM_COLS.ACTIVO] !== "SÍ" && !hasEndDate) return false;
    if (startDate instanceof Date && startDate > endOfMonth) return false;
    if (hasEndDate && endDate < startOfMonth) return false;
    return true;
  }

  function sumTeamByMonth_(rows, months, columnIndex, transform) {
    return months.map((month) =>
      rows.reduce((total, row) => {
        if (!isTeamMemberActiveInMonth_(row, month)) return total;
        const rawValue = Number(row[columnIndex]) || 0;
        return total + (transform ? transform(rawValue, row) : rawValue);
      }, 0),
    );
  }

  function buildTeamCostSeries_(rows, months) {
    const result = {
      gross: emptySeries_(months.length),
      socialSecurity: emptySeries_(months.length),
      net: emptySeries_(months.length),
      extraPayments: emptySeries_(months.length),
      overtime: emptySeries_(months.length),
      otherCosts: emptySeries_(months.length),
      total: emptySeries_(months.length),
    };

    months.forEach((month, monthPosition) => {
      rows.forEach((row) => {
        if (!isTeamMemberActiveInMonth_(row, month)) return;

        const gross = Number(row[TEAM_COLS.BRUTO_MENSUAL]) || 0;
        const socialSecurityRate = Number(row[TEAM_COLS.SS_EMPRESA]) || 0;
        const extraPaymentCount = Math.min(
          2,
          Math.max(
            0,
            Math.round(Number(row[TEAM_COLS.PAGAS_EXTRA_ANUALES]) || 0),
          ),
        );
        const extraPaymentAmount =
          Number(row[TEAM_COLS.IMPORTE_PAGA_EXTRA]) || 0;
        const overtimeGross =
          (Number(row[TEAM_COLS.HORAS_EXTRA_MES]) || 0) *
          (Number(row[TEAM_COLS.PRECIO_HORA_EXTRA]) || 0);
        const otherCosts = Number(row[TEAM_COLS.OTROS_COSTES_MES]) || 0;
        const extraMonth1 = SPANISH_MONTHS.findIndex(
          (name) =>
            normalizeText_(name) ===
            normalizeText_(row[TEAM_COLS.MES_PAGA_EXTRA_1]),
        );
        const extraMonth2 = SPANISH_MONTHS.findIndex(
          (name) =>
            normalizeText_(name) ===
            normalizeText_(row[TEAM_COLS.MES_PAGA_EXTRA_2]),
        );
        const prorated =
          normalizeText_(row[TEAM_COLS.PAGAS_PRORRATEADAS]) === "si";
        const hasCompleteSchedule =
          extraPaymentCount === 0 ||
          (extraMonth1 >= 0 && (extraPaymentCount < 2 || extraMonth2 >= 0));
        let extraGross = 0;

        if (extraPaymentCount > 0) {
          if (prorated || !hasCompleteSchedule) {
            extraGross = (extraPaymentCount * extraPaymentAmount) / 12;
          } else {
            if (month.getMonth() === extraMonth1)
              extraGross += extraPaymentAmount;
            if (extraPaymentCount > 1 && month.getMonth() === extraMonth2)
              extraGross += extraPaymentAmount;
          }
        }

        const ordinarySocialSecurity = gross * socialSecurityRate;
        const extraSocialSecurity = extraGross * socialSecurityRate;
        const overtimeSocialSecurity = overtimeGross * socialSecurityRate;
        const extraEmployerCost = extraGross + extraSocialSecurity;
        const overtimeEmployerCost = overtimeGross + overtimeSocialSecurity;

        result.gross[monthPosition] += gross;
        result.socialSecurity[monthPosition] +=
          ordinarySocialSecurity + extraSocialSecurity + overtimeSocialSecurity;
        result.net[monthPosition] += Number(row[TEAM_COLS.NETO_MENSUAL]) || 0;
        result.extraPayments[monthPosition] += extraEmployerCost;
        result.overtime[monthPosition] += overtimeEmployerCost;
        result.otherCosts[monthPosition] += otherCosts;
        result.total[monthPosition] +=
          gross +
          ordinarySocialSecurity +
          extraEmployerCost +
          overtimeEmployerCost +
          otherCosts;
      });
    });

    return result;
  }

  function sumBalanceAdjustments_(rows, timeline, today) {
    const months = timeline.months;
    const monthIndex = indexByMonth_(months);
    const firstMonth = months[0];
    const lastMonth = months[months.length - 1];
    const result = {};

    ["Operativo", "Inversión", "Financiación"].forEach((flowType) => {
      result[flowType] = {
        actual: emptySeries_(months.length),
        forecast: emptySeries_(months.length),
      };
    });
    result.internalTransfers = emptySeries_(months.length);

    rows.forEach((row) => {
      const date = row[BALANCE_COLS.FECHA];
      const index = resolveMonthIndex_(date, monthIndex, firstMonth, lastMonth);
      if (index === -1) return;

      const amount = Number(row[BALANCE_COLS.IMPORTE]) || 0;
      const hasOrigin =
        row[BALANCE_COLS.CUENTA_ORIGEN] !== "" &&
        row[BALANCE_COLS.CUENTA_ORIGEN] != null;
      const hasDestination =
        row[BALANCE_COLS.CUENTA_DESTINO] !== "" &&
        row[BALANCE_COLS.CUENTA_DESTINO] != null;
      if (hasOrigin && hasDestination) {
        result.internalTransfers[index] += amount;
        return;
      }

      const flowType = result[row[BALANCE_COLS.TIPO_FLUJO]]
        ? row[BALANCE_COLS.TIPO_FLUJO]
        : "Operativo";
      const scenario = date <= today ? "actual" : "forecast";
      result[flowType][scenario][index] += amount;
    });

    return result;
  }

  function buildInventorySeries_(rows, months) {
    const monthIndex = indexByMonth_(months);
    const firstMonth = months[0];
    const lastMonth = months[months.length - 1];
    const opening = emptySeries_(months.length);
    const adjustment = emptySeries_(months.length);
    const closing = new Array(months.length).fill(null);

    const orderedRows = rows
      .filter((row) => row[INVENTORY_COLS.FECHA_CIERRE] instanceof Date)
      .sort(
        (left, right) =>
          left[INVENTORY_COLS.FECHA_CIERRE] -
          right[INVENTORY_COLS.FECHA_CIERRE],
      );
    const previousClose = orderedRows
      .filter((row) => row[INVENTORY_COLS.FECHA_CIERRE] < firstMonth)
      .pop();

    orderedRows.forEach((row) => {
      const index = resolveMonthIndex_(
        row[INVENTORY_COLS.FECHA_CIERRE],
        monthIndex,
        firstMonth,
        lastMonth,
      );
      if (index === -1) return;
      opening[index] = Number(row[INVENTORY_COLS.VALOR_CONTABLE]) || 0;
      adjustment[index] += Number(row[INVENTORY_COLS.AJUSTE]) || 0;
      closing[index] = Number(row[INVENTORY_COLS.VALOR_FINAL]) || 0;
    });

    let lastClosing = previousClose
      ? Number(previousClose[INVENTORY_COLS.VALOR_FINAL]) || 0
      : 0;
    for (let index = 0; index < months.length; index++) {
      if (closing[index] == null) {
        opening[index] = lastClosing;
        closing[index] = lastClosing;
      } else {
        lastClosing = closing[index];
      }
    }

    return { opening, adjustment, closing };
  }

  function buildBalanceSeries_(
    receipts,
    payments,
    currentMonthIndex,
    currentBalance,
  ) {
    const netCashflow = sumSeries_(receipts, payments);
    const openingBalance = emptySeries_(receipts.length);
    const closingBalance = emptySeries_(receipts.length);

    closingBalance[currentMonthIndex] = currentBalance;
    openingBalance[currentMonthIndex] =
      currentBalance - netCashflow[currentMonthIndex];

    for (let index = currentMonthIndex - 1; index >= 0; index--) {
      closingBalance[index] = openingBalance[index + 1];
      openingBalance[index] = closingBalance[index] - netCashflow[index];
    }
    for (let index = currentMonthIndex + 1; index < receipts.length; index++) {
      openingBalance[index] = closingBalance[index - 1];
      closingBalance[index] = openingBalance[index] + netCashflow[index];
    }

    return { netCashflow, openingBalance, closingBalance };
  }

  function buildAnchoredBalanceSeries_(
    receipts,
    payments,
    anchorMonthIndex,
    openingBalance,
  ) {
    const netCashflow = sumSeries_(receipts, payments);
    const openingBalances = new Array(receipts.length).fill(null);
    const closingBalances = new Array(receipts.length).fill(null);

    if (anchorMonthIndex < 0 || anchorMonthIndex >= receipts.length) {
      return {
        netCashflow,
        openingBalance: openingBalances,
        closingBalance: closingBalances,
      };
    }

    openingBalances[anchorMonthIndex] = openingBalance;
    closingBalances[anchorMonthIndex] =
      openingBalance + netCashflow[anchorMonthIndex];
    for (let index = anchorMonthIndex + 1; index < receipts.length; index++) {
      openingBalances[index] = closingBalances[index - 1];
      closingBalances[index] = openingBalances[index] + netCashflow[index];
    }

    return {
      netCashflow,
      openingBalance: openingBalances,
      closingBalance: closingBalances,
    };
  }

  function sumActualTransactionsBetween_(rows, startDate, endDate) {
    return rows.reduce((total, row) => {
      const paymentDate = row[7];
      if (row[9] !== "SÍ" || !(paymentDate instanceof Date)) return total;
      if (paymentDate < startDate || paymentDate > endDate) return total;
      return total + (Number(row[6]) || 0);
    }, 0);
  }

  function sumExternalAdjustmentsBetween_(rows, startDate, endDate) {
    return rows.reduce((total, row) => {
      const date = row[BALANCE_COLS.FECHA];
      if (!(date instanceof Date) || date < startDate || date > endDate)
        return total;
      const hasOrigin =
        row[BALANCE_COLS.CUENTA_ORIGEN] !== "" &&
        row[BALANCE_COLS.CUENTA_ORIGEN] != null;
      const hasDestination =
        row[BALANCE_COLS.CUENTA_DESTINO] !== "" &&
        row[BALANCE_COLS.CUENTA_DESTINO] != null;
      return hasOrigin && hasDestination
        ? total
        : total + (Number(row[BALANCE_COLS.IMPORTE]) || 0);
    }, 0);
  }

  function pointSeries_(length, index, value) {
    const values = new Array(length).fill(null);
    if (index >= 0 && index < length) values[index] = value;
    return values;
  }

  function metric_(
    id,
    group,
    label,
    scenario,
    criterion,
    unit,
    values,
    aggregation,
  ) {
    return {
      id,
      group,
      label,
      scenario,
      criterion,
      unit,
      values,
      aggregation: aggregation || "sum",
    };
  }

  function aggregateMetric_(metric, currentMonthIndex) {
    const numericValues = metric.values
      .filter(
        (value) =>
          value !== null && value !== "" && Number.isFinite(Number(value)),
      )
      .map(Number);
    if (metric.aggregation === "ending")
      return numericValues[numericValues.length - 1] || 0;
    if (metric.aggregation === "opening") return numericValues[0] || 0;
    if (metric.aggregation === "current")
      return Number(metric.values[currentMonthIndex]) || 0;
    if (metric.aggregation === "average") {
      return numericValues.length === 0
        ? 0
        : numericValues.reduce((sum, value) => sum + value, 0) /
            numericValues.length;
    }
    return numericValues.reduce((sum, value) => sum + value, 0);
  }

  function buildMetrics_(ss, timeline, today) {
    const months = timeline.months;
    const salesRows = readRows_(ss, getSheetName_("sales", "Ventas"), 14);
    const refundRows = readRows_(ss, getSheetName_("refunds", "Abonos"), 14);
    const purchaseRows = readRows_(
      ss,
      getSheetName_("purchases", "Compras"),
      14,
    );
    const expenseRows = readRows_(ss, getSheetName_("expenses", "Gastos"), 14);
    const sales = accumulateTransactions_(salesRows, timeline, today);
    const refunds = accumulateTransactions_(refundRows, timeline, today);
    const purchases = accumulateTransactions_(purchaseRows, timeline, today);
    const expenses = accumulateTransactions_(expenseRows, timeline, today);
    const fixedRows = readRows_(
      ss,
      getSheetName_("fixed_expenses", "Gastos Fijos"),
      15,
      MASTER_COLS.CONCEPTO,
    );
    const recurringRows = readRows_(
      ss,
      getSheetName_("recurring_income", "Ingresos Recurrentes"),
      15,
      MASTER_COLS.CONCEPTO,
    );
    const teamRows = readRows_(ss, getSheetName_("team", "Equipo"), 26, 1);
    const balanceRows = readRows_(
      ss,
      getSheetName_("balance_adjustments", "Ajustes de Saldo"),
      8,
      BALANCE_COLS.FECHA,
    );
    const inventoryRows = readRows_(
      ss,
      getSheetName_("inventory", "Inventario"),
      6,
      INVENTORY_COLS.FECHA_CIERRE,
    );

    const netRevenueBase = sumSeries_(sales.invoicedBase, refunds.invoicedBase);
    const netRevenueTax = sumSeries_(sales.invoicedTax, refunds.invoicedTax);
    const netRevenueTotal = sumSeries_(
      sales.invoicedTotal,
      refunds.invoicedTotal,
    );
    const operatingCostsBase = sumSeries_(
      purchases.invoicedBase,
      expenses.invoicedBase,
    );
    const operatingCostsTax = sumSeries_(
      purchases.invoicedTax,
      expenses.invoicedTax,
    );
    const operatingCostsTotal = sumSeries_(
      purchases.invoicedTotal,
      expenses.invoicedTotal,
    );

    const recurringOperating = sumRecurringByMonth_(
      recurringRows,
      months,
      "Operativo",
    );
    const recurringInvesting = sumRecurringByMonth_(
      recurringRows,
      months,
      "Inversión",
    );
    const recurringFinancing = sumRecurringByMonth_(
      recurringRows,
      months,
      "Financiación",
    );
    const recurringTotal = sumSeries_(
      recurringOperating,
      recurringInvesting,
      recurringFinancing,
    );
    const fixedOperating = sumRecurringByMonth_(fixedRows, months, "Operativo");
    const fixedInvesting = sumRecurringByMonth_(fixedRows, months, "Inversión");
    const fixedFinancing = sumRecurringByMonth_(
      fixedRows,
      months,
      "Financiación",
    );
    const fixedTotal = sumSeries_(
      fixedOperating,
      fixedInvesting,
      fixedFinancing,
    );

    const payroll = buildTeamCostSeries_(teamRows, months);
    const payrollGross = payroll.gross;
    const payrollSocialSecurity = payroll.socialSecurity;
    const payrollNet = payroll.net;
    const payrollCost = payroll.total;
    const terminationProvision = sumTeamByMonth_(
      teamRows,
      months,
      TEAM_COLS.PROVISION_DESPIDO,
    );
    const activeEmployees = sumTeamByMonth_(
      teamRows,
      months,
      TEAM_COLS.ACTIVO,
      () => 1,
    );
    const fullTimeEquivalent = sumTeamByMonth_(
      teamRows,
      months,
      TEAM_COLS.HORAS_SEMANALES,
      (hours) => hours / 40,
    );

    const inventory = buildInventorySeries_(inventoryRows, months);
    const balance = sumBalanceAdjustments_(balanceRows, timeline, today);
    const balanceActual = sumSeries_(
      balance.Operativo.actual,
      balance.Inversión.actual,
      balance.Financiación.actual,
    );
    const balanceForecast = sumSeries_(
      balance.Operativo.forecast,
      balance.Inversión.forecast,
      balance.Financiación.forecast,
    );

    const collectionsActual = sumSeries_(sales.cashActual, refunds.cashActual);
    const paymentsActual = negateSeries_(
      sumSeries_(purchases.cashActual, expenses.cashActual),
    );
    const receivablesForecast = sumSeries_(
      sales.cashForecast,
      refunds.cashForecast,
    );
    const payablesForecast = sumSeries_(
      purchases.cashForecast,
      expenses.cashForecast,
    );
    const receivablesOpen = sumSeries_(
      sales.pendingByDueDate,
      refunds.pendingByDueDate,
    );
    const payablesOpen = sumSeries_(
      purchases.pendingByDueDate,
      expenses.pendingByDueDate,
    );
    const receivablesSnapshot = sumSeries_(
      sales.openSnapshot,
      refunds.openSnapshot,
    );
    const payablesSnapshot = sumSeries_(
      purchases.openSnapshot,
      expenses.openSnapshot,
    );
    const receivablesOverdue = sumSeries_(
      sales.overdueSnapshot,
      refunds.overdueSnapshot,
    );
    const payablesOverdue = sumSeries_(
      purchases.overdueSnapshot,
      expenses.overdueSnapshot,
    );
    const receivablesNotDue = sumSeries_(
      sales.notDueSnapshot,
      refunds.notDueSnapshot,
    );
    const payablesNotDue = sumSeries_(
      purchases.notDueSnapshot,
      expenses.notDueSnapshot,
    );

    const cashReceipts = emptySeries_(months.length);
    const cashPayments = emptySeries_(months.length);
    for (let index = 0; index < months.length; index++) {
      const isForecast = index > timeline.currentMonthIndex;
      const adjustment = isForecast
        ? balanceForecast[index]
        : balanceActual[index];
      cashReceipts[index] =
        (isForecast
          ? receivablesForecast[index] + recurringTotal[index]
          : collectionsActual[index]) + Math.max(0, adjustment);
      cashPayments[index] = -(
        (isForecast
          ? payablesForecast[index] + fixedTotal[index] + payrollCost[index]
          : -paymentsActual[index]) + Math.max(0, -adjustment)
      );
    }

    const bankBalances = readBankBalances_(ss);
    const openingDate = parseDateValue_(
      SettingsReader.get("cash_opening_date", ""),
    );
    const currentBalanceDate = parseDateValue_(
      SettingsReader.get("cash_current_balance_date", ""),
    );
    const firstMonth = months[0];
    const openingMonthIndex = openingDate
      ? months.findIndex((month) => monthKey_(month) === monthKey_(openingDate))
      : -1;
    const openingConfigured =
      bankBalances.activeAccounts > 0 &&
      bankBalances.openingAccounts === bankBalances.activeAccounts &&
      openingDate instanceof Date &&
      openingDate.getDate() === 1 &&
      openingDate >= firstMonth &&
      openingDate <= today;
    const currentBalanceConfigured =
      bankBalances.activeAccounts > 0 &&
      bankBalances.currentAccounts === bankBalances.activeAccounts &&
      currentBalanceDate instanceof Date &&
      currentBalanceDate >= firstMonth &&
      currentBalanceDate <= today;
    const reconciliationReady =
      openingConfigured &&
      currentBalanceConfigured &&
      currentBalanceDate >= openingDate;
    const balances = buildAnchoredBalanceSeries_(
      cashReceipts,
      cashPayments,
      openingConfigured ? openingMonthIndex : -1,
      openingConfigured ? bankBalances.opening : 0,
    );

    let theoreticalAtCurrentDate = 0;
    let reconciliationDifference = 0;
    if (reconciliationReady) {
      theoreticalAtCurrentDate =
        bankBalances.opening +
        sumActualTransactionsBetween_(
          salesRows,
          openingDate,
          currentBalanceDate,
        ) +
        sumActualTransactionsBetween_(
          refundRows,
          openingDate,
          currentBalanceDate,
        ) -
        sumActualTransactionsBetween_(
          purchaseRows,
          openingDate,
          currentBalanceDate,
        ) -
        sumActualTransactionsBetween_(
          expenseRows,
          openingDate,
          currentBalanceDate,
        ) +
        sumExternalAdjustmentsBetween_(
          balanceRows,
          openingDate,
          currentBalanceDate,
        );
      reconciliationDifference =
        bankBalances.current - theoreticalAtCurrentDate;
    }
    const currentBalanceMonthIndex = currentBalanceDate
      ? months.findIndex(
          (month) => monthKey_(month) === monthKey_(currentBalanceDate),
        )
      : timeline.currentMonthIndex;
    const operatingCashflow = emptySeries_(months.length);
    const investingCashflow = emptySeries_(months.length);
    const financingCashflow = emptySeries_(months.length);
    for (let index = 0; index < months.length; index++) {
      if (index <= timeline.currentMonthIndex) {
        operatingCashflow[index] =
          collectionsActual[index] +
          paymentsActual[index] +
          balance.Operativo.actual[index];
        investingCashflow[index] = balance.Inversión.actual[index];
        financingCashflow[index] = balance.Financiación.actual[index];
      } else {
        operatingCashflow[index] =
          receivablesForecast[index] -
          payablesForecast[index] +
          recurringOperating[index] -
          fixedOperating[index] -
          payrollCost[index] +
          balance.Operativo.forecast[index];
        investingCashflow[index] =
          recurringInvesting[index] -
          fixedInvesting[index] +
          balance.Inversión.forecast[index];
        financingCashflow[index] =
          recurringFinancing[index] -
          fixedFinancing[index] +
          balance.Financiación.forecast[index];
      }
    }
    const freeCashflow = sumSeries_(operatingCashflow, investingCashflow);
    const documentOperatingResult = sumSeries_(
      netRevenueBase,
      negateSeries_(operatingCostsBase),
      inventory.adjustment,
    );
    const plannedRecurringResult = sumSeries_(
      recurringOperating,
      negateSeries_(fixedOperating),
      negateSeries_(payrollCost),
    );
    const operatingResult = documentOperatingResult.map((value, index) =>
      index <= timeline.currentMonthIndex
        ? value
        : plannedRecurringResult[index],
    );
    const operatingRevenue = netRevenueBase.map((value, index) =>
      index <= timeline.currentMonthIndex ? value : recurringOperating[index],
    );
    const operatingMargin = ratioSeries_(operatingResult, operatingRevenue);
    const ivaNet = subtractSeries_(netRevenueTax, operatingCostsTax);

    return [
      metric_(
        "SALES_INVOICED_BASE",
        "Facturación",
        "Ventas facturadas (base)",
        "Real",
        "Fecha documento",
        "currency",
        sales.invoicedBase,
      ),
      metric_(
        "SALES_INVOICED_TAX",
        "Facturación",
        "IVA repercutido en ventas",
        "Real",
        "Fecha documento",
        "currency",
        sales.invoicedTax,
      ),
      metric_(
        "SALES_INVOICED_TOTAL",
        "Facturación",
        "Ventas facturadas (total)",
        "Real",
        "Fecha documento",
        "currency",
        sales.invoicedTotal,
      ),
      metric_(
        "REFUNDS_INVOICED_BASE",
        "Facturación",
        "Abonos emitidos (base)",
        "Real",
        "Fecha documento",
        "currency",
        refunds.invoicedBase,
      ),
      metric_(
        "NET_REVENUE_BASE",
        "Facturación",
        "Facturación neta (base)",
        "Real",
        "Fecha documento",
        "currency",
        netRevenueBase,
      ),
      metric_(
        "NET_REVENUE_TOTAL",
        "Facturación",
        "Facturación neta (total)",
        "Real",
        "Fecha documento",
        "currency",
        netRevenueTotal,
      ),
      metric_(
        "SALES_DOCUMENT_COUNT",
        "Facturación",
        "Número de facturas de venta",
        "Real",
        "Fecha documento",
        "number",
        sales.documentCount,
      ),
      metric_(
        "REFUND_DOCUMENT_COUNT",
        "Facturación",
        "Número de abonos",
        "Real",
        "Fecha documento",
        "number",
        refunds.documentCount,
      ),
      metric_(
        "AVERAGE_SALE_INVOICE",
        "Facturación",
        "Factura media de venta",
        "Real",
        "Fecha documento",
        "currency",
        ratioSeries_(sales.invoicedTotal, sales.documentCount),
        "average",
      ),

      metric_(
        "PURCHASES_INVOICED_BASE",
        "Compras y Gastos",
        "Facturas de compra (base)",
        "Real",
        "Fecha documento",
        "currency",
        purchases.invoicedBase,
      ),
      metric_(
        "PURCHASES_INVOICED_TAX",
        "Compras y Gastos",
        "IVA de compras",
        "Real",
        "Fecha documento",
        "currency",
        purchases.invoicedTax,
      ),
      metric_(
        "PURCHASES_INVOICED_TOTAL",
        "Compras y Gastos",
        "Facturas de compra (total)",
        "Real",
        "Fecha documento",
        "currency",
        purchases.invoicedTotal,
      ),
      metric_(
        "EXPENSES_INVOICED_BASE",
        "Compras y Gastos",
        "Gastos contabilizados (base)",
        "Real",
        "Fecha documento",
        "currency",
        expenses.invoicedBase,
      ),
      metric_(
        "EXPENSES_INVOICED_TAX",
        "Compras y Gastos",
        "IVA de gastos",
        "Real",
        "Fecha documento",
        "currency",
        expenses.invoicedTax,
      ),
      metric_(
        "EXPENSES_INVOICED_TOTAL",
        "Compras y Gastos",
        "Gastos contabilizados (total)",
        "Real",
        "Fecha documento",
        "currency",
        expenses.invoicedTotal,
      ),
      metric_(
        "OPERATING_COSTS_BASE",
        "Compras y Gastos",
        "Compras y gastos (base)",
        "Real",
        "Fecha documento",
        "currency",
        operatingCostsBase,
      ),
      metric_(
        "OPERATING_COSTS_TOTAL",
        "Compras y Gastos",
        "Compras y gastos (total)",
        "Real",
        "Fecha documento",
        "currency",
        operatingCostsTotal,
      ),
      metric_(
        "PURCHASE_DOCUMENT_COUNT",
        "Compras y Gastos",
        "Número de facturas de compra",
        "Real",
        "Fecha documento",
        "number",
        purchases.documentCount,
      ),
      metric_(
        "EXPENSE_DOCUMENT_COUNT",
        "Compras y Gastos",
        "Número de documentos de gasto",
        "Real",
        "Fecha documento",
        "number",
        expenses.documentCount,
      ),

      metric_(
        "COLLECTIONS_ACTUAL",
        "Tesorería Real",
        "Cobros realizados",
        "Real",
        "Fecha pago",
        "currency",
        collectionsActual,
      ),
      metric_(
        "PURCHASE_PAYMENTS_ACTUAL",
        "Tesorería Real",
        "Pagos de compras realizados",
        "Real",
        "Fecha pago",
        "currency",
        negateSeries_(purchases.cashActual),
      ),
      metric_(
        "EXPENSE_PAYMENTS_ACTUAL",
        "Tesorería Real",
        "Pagos de gastos realizados",
        "Real",
        "Fecha pago",
        "currency",
        negateSeries_(expenses.cashActual),
      ),
      metric_(
        "PAYMENTS_ACTUAL",
        "Tesorería Real",
        "Pagos realizados",
        "Real",
        "Fecha pago",
        "currency",
        paymentsActual,
      ),
      metric_(
        "NET_CASHFLOW_ACTUAL",
        "Tesorería Real",
        "Flujo neto realizado",
        "Real",
        "Fecha pago",
        "currency",
        sumSeries_(collectionsActual, paymentsActual),
      ),

      metric_(
        "RECEIVABLES_OPEN",
        "Capital Circulante",
        "Pendiente total de cobro",
        "Pendiente",
        "Situación actual",
        "currency",
        receivablesSnapshot,
        "current",
      ),
      metric_(
        "RECEIVABLES_DUE",
        "Capital Circulante",
        "Pendiente de cobro por vencimiento",
        "Pendiente",
        "Fecha vencimiento",
        "currency",
        receivablesOpen,
      ),
      metric_(
        "RECEIVABLES_OVERDUE",
        "Capital Circulante",
        "Pendiente de cobro vencido",
        "Pendiente",
        "Fecha vencimiento",
        "currency",
        receivablesOverdue,
        "current",
      ),
      metric_(
        "RECEIVABLES_NOT_DUE",
        "Capital Circulante",
        "Pendiente de cobro no vencido",
        "Pendiente",
        "Situación actual",
        "currency",
        receivablesNotDue,
        "current",
      ),
      metric_(
        "PAYABLES_OPEN",
        "Capital Circulante",
        "Pendiente total de pago",
        "Pendiente",
        "Situación actual",
        "currency",
        negateSeries_(payablesSnapshot),
        "current",
      ),
      metric_(
        "PAYABLES_DUE",
        "Capital Circulante",
        "Pendiente de pago por vencimiento",
        "Pendiente",
        "Fecha vencimiento",
        "currency",
        negateSeries_(payablesOpen),
      ),
      metric_(
        "PAYABLES_OVERDUE",
        "Capital Circulante",
        "Pendiente de pago vencido",
        "Pendiente",
        "Fecha vencimiento",
        "currency",
        negateSeries_(payablesOverdue),
        "current",
      ),
      metric_(
        "PAYABLES_NOT_DUE",
        "Capital Circulante",
        "Pendiente de pago no vencido",
        "Pendiente",
        "Situación actual",
        "currency",
        negateSeries_(payablesNotDue),
        "current",
      ),

      metric_(
        "RECURRING_INCOME_OPERATING",
        "Planificación Recurrente",
        "Ingresos recurrentes operativos",
        "Planificado",
        "Calendario recurrente",
        "currency",
        recurringOperating,
      ),
      metric_(
        "RECURRING_INCOME_INVESTING",
        "Planificación Recurrente",
        "Ingresos recurrentes de inversión",
        "Planificado",
        "Calendario recurrente",
        "currency",
        recurringInvesting,
      ),
      metric_(
        "RECURRING_INCOME_FINANCING",
        "Planificación Recurrente",
        "Ingresos recurrentes de financiación",
        "Planificado",
        "Calendario recurrente",
        "currency",
        recurringFinancing,
      ),
      metric_(
        "RECURRING_INCOME_TOTAL",
        "Planificación Recurrente",
        "Ingresos recurrentes totales",
        "Planificado",
        "Calendario recurrente",
        "currency",
        recurringTotal,
      ),
      metric_(
        "FIXED_EXPENSE_OPERATING",
        "Planificación Recurrente",
        "Gastos fijos operativos",
        "Planificado",
        "Calendario recurrente",
        "currency",
        negateSeries_(fixedOperating),
      ),
      metric_(
        "FIXED_EXPENSE_INVESTING",
        "Planificación Recurrente",
        "Gastos fijos de inversión",
        "Planificado",
        "Calendario recurrente",
        "currency",
        negateSeries_(fixedInvesting),
      ),
      metric_(
        "FIXED_EXPENSE_FINANCING",
        "Planificación Recurrente",
        "Gastos fijos de financiación",
        "Planificado",
        "Calendario recurrente",
        "currency",
        negateSeries_(fixedFinancing),
      ),
      metric_(
        "FIXED_EXPENSE_TOTAL",
        "Planificación Recurrente",
        "Gastos fijos totales",
        "Planificado",
        "Calendario recurrente",
        "currency",
        negateSeries_(fixedTotal),
      ),

      metric_(
        "PAYROLL_GROSS",
        "Personal",
        "Salario bruto ordinario",
        "Planificado",
        "Vigencia contractual",
        "currency",
        negateSeries_(payrollGross),
      ),
      metric_(
        "PAYROLL_SOCIAL_SECURITY",
        "Personal",
        "Seguridad Social empresa total",
        "Planificado",
        "Vigencia contractual y calendario de pago",
        "currency",
        negateSeries_(payrollSocialSecurity),
      ),
      metric_(
        "PAYROLL_NET",
        "Personal",
        "Nómina neta ordinaria",
        "Planificado",
        "Vigencia contractual",
        "currency",
        negateSeries_(payrollNet),
      ),
      metric_(
        "PAYROLL_EXTRA_PAYMENTS",
        "Personal",
        "Pagas extra (coste empresa)",
        "Planificado",
        "Prorrata o mes configurado",
        "currency",
        negateSeries_(payroll.extraPayments),
      ),
      metric_(
        "PAYROLL_OVERTIME",
        "Personal",
        "Horas extra (coste empresa)",
        "Planificado",
        "Vigencia contractual",
        "currency",
        negateSeries_(payroll.overtime),
      ),
      metric_(
        "PAYROLL_OTHER_COSTS",
        "Personal",
        "Otros costes de personal",
        "Planificado",
        "Vigencia contractual",
        "currency",
        negateSeries_(payroll.otherCosts),
      ),
      metric_(
        "PAYROLL_TOTAL_COST",
        "Personal",
        "Coste empresarial total",
        "Planificado",
        "Calendario de pago y vigencia contractual",
        "currency",
        negateSeries_(payrollCost),
      ),
      metric_(
        "TERMINATION_PROVISION",
        "Personal",
        "Provisión por despido",
        "Planificado",
        "Vigencia contractual",
        "currency",
        negateSeries_(terminationProvision),
      ),
      metric_(
        "ACTIVE_EMPLOYEES",
        "Personal",
        "Personas activas",
        "Planificado",
        "Vigencia contractual",
        "number",
        activeEmployees,
        "average",
      ),
      metric_(
        "FULL_TIME_EQUIVALENT",
        "Personal",
        "Plantilla equivalente a jornada completa",
        "Planificado",
        "Vigencia contractual",
        "number",
        fullTimeEquivalent,
        "average",
      ),

      metric_(
        "INVENTORY_OPENING",
        "Inventario",
        "Inventario inicial",
        "Real",
        "Fecha cierre",
        "currency",
        inventory.opening,
        "opening",
      ),
      metric_(
        "INVENTORY_ADJUSTMENT",
        "Inventario",
        "Variación de existencias",
        "Real",
        "Fecha cierre",
        "currency",
        inventory.adjustment,
      ),
      metric_(
        "INVENTORY_CLOSING",
        "Inventario",
        "Inventario final",
        "Real",
        "Fecha cierre",
        "currency",
        inventory.closing,
        "ending",
      ),

      metric_(
        "BALANCE_OPERATING_ACTUAL",
        "Ajustes de Saldo",
        "Ajustes operativos realizados",
        "Real",
        "Fecha movimiento",
        "currency",
        balance.Operativo.actual,
      ),
      metric_(
        "BALANCE_INVESTING_ACTUAL",
        "Ajustes de Saldo",
        "Ajustes de inversión realizados",
        "Real",
        "Fecha movimiento",
        "currency",
        balance.Inversión.actual,
      ),
      metric_(
        "BALANCE_FINANCING_ACTUAL",
        "Ajustes de Saldo",
        "Ajustes de financiación realizados",
        "Real",
        "Fecha movimiento",
        "currency",
        balance.Financiación.actual,
      ),
      metric_(
        "BALANCE_FORECAST",
        "Ajustes de Saldo",
        "Ajustes externos previstos",
        "Previsto",
        "Fecha movimiento",
        "currency",
        balanceForecast,
      ),
      metric_(
        "INTERNAL_TRANSFERS",
        "Ajustes de Saldo",
        "Traspasos internos informativos",
        "Informativo",
        "Fecha movimiento",
        "currency",
        balance.internalTransfers,
      ),

      metric_(
        "BANK_OPENING_BALANCE",
        "Conciliación Bancaria",
        "Saldo inicial declarado",
        "Declarado",
        "Fecha saldo inicial",
        "currency",
        pointSeries_(months.length, openingMonthIndex, bankBalances.opening),
        "opening",
      ),
      metric_(
        "BANK_OPENING_COMPLETENESS",
        "Conciliación Bancaria",
        "Cuentas con saldo inicial completo",
        "Control",
        "Fecha saldo inicial",
        "percentage",
        pointSeries_(
          months.length,
          timeline.currentMonthIndex,
          openingConfigured ? 1 : 0,
        ),
        "current",
      ),
      metric_(
        "BANK_CURRENT_BALANCE",
        "Conciliación Bancaria",
        "Saldo actual declarado",
        "Declarado",
        "Fecha saldo actual",
        "currency",
        pointSeries_(
          months.length,
          currentBalanceMonthIndex,
          bankBalances.current,
        ),
      ),
      metric_(
        "BANK_CURRENT_COMPLETENESS",
        "Conciliación Bancaria",
        "Cuentas con saldo actual completo",
        "Control",
        "Fecha saldo actual",
        "percentage",
        pointSeries_(
          months.length,
          timeline.currentMonthIndex,
          currentBalanceConfigured ? 1 : 0,
        ),
        "current",
      ),
      metric_(
        "BANK_RECONCILIATION_READY",
        "Conciliación Bancaria",
        "Conciliación disponible",
        "Control",
        "Fechas y saldos completos",
        "percentage",
        pointSeries_(
          months.length,
          timeline.currentMonthIndex,
          reconciliationReady ? 1 : 0,
        ),
        "current",
      ),
      metric_(
        "BANK_THEORETICAL_AT_RECONCILIATION",
        "Conciliación Bancaria",
        "Saldo teórico en fecha de conciliación",
        "Calculado",
        "Desde saldo inicial",
        "currency",
        pointSeries_(
          months.length,
          currentBalanceMonthIndex,
          theoreticalAtCurrentDate,
        ),
      ),
      metric_(
        "BANK_RECONCILIATION_DIFFERENCE",
        "Conciliación Bancaria",
        "Descuadre bancario",
        "Control",
        "Fecha saldo actual",
        "currency",
        pointSeries_(
          months.length,
          currentBalanceMonthIndex,
          reconciliationDifference,
        ),
      ),

      metric_(
        "RECEIVABLES_FORECAST",
        "Previsión de Caja",
        "Cobros pendientes previstos",
        "Previsto",
        "Fecha vencimiento",
        "currency",
        receivablesForecast,
      ),
      metric_(
        "PAYABLES_FORECAST",
        "Previsión de Caja",
        "Pagos pendientes previstos",
        "Previsto",
        "Fecha vencimiento",
        "currency",
        negateSeries_(payablesForecast),
      ),
      metric_(
        "MATRIX_COBROS",
        "Previsión de Caja",
        "Cobros reales / previstos",
        "Combinado",
        "Pago o previsión",
        "currency",
        cashReceipts,
      ),
      metric_(
        "MATRIX_PAGOS",
        "Previsión de Caja",
        "Pagos reales / previstos",
        "Combinado",
        "Pago o previsión",
        "currency",
        cashPayments,
      ),
      metric_(
        "MATRIX_FLUJO_NETO",
        "Previsión de Caja",
        "Variación mensual de caja",
        "Combinado",
        "Pago o previsión",
        "currency",
        balances.netCashflow,
      ),
      metric_(
        "MATRIX_SALDO_ANTERIOR",
        "Previsión de Caja",
        "Saldo acumulado anterior",
        "Combinado",
        "Arrastre mensual",
        "currency",
        balances.openingBalance,
        "opening",
      ),
      metric_(
        "MATRIX_SALDO",
        "Previsión de Caja",
        "Saldo acumulado final",
        "Combinado",
        "Arrastre mensual",
        "currency",
        balances.closingBalance,
        "ending",
      ),
      metric_(
        "CASHFLOW_OPERATING",
        "Flujo por Actividad",
        "Flujo de caja operativo",
        "Combinado",
        "Real o previsión",
        "currency",
        operatingCashflow,
      ),
      metric_(
        "CASHFLOW_INVESTING",
        "Flujo por Actividad",
        "Flujo de caja de inversión",
        "Combinado",
        "Real o previsión",
        "currency",
        investingCashflow,
      ),
      metric_(
        "CASHFLOW_FINANCING",
        "Flujo por Actividad",
        "Flujo de caja de financiación",
        "Combinado",
        "Real o previsión",
        "currency",
        financingCashflow,
      ),
      metric_(
        "FREE_CASHFLOW",
        "Flujo por Actividad",
        "Flujo de caja libre",
        "Combinado",
        "Real o previsión",
        "currency",
        freeCashflow,
      ),

      metric_(
        "IVA_NET_MONTH",
        "Fiscalidad",
        "Saldo neto de IVA",
        "Real",
        "Fecha documento",
        "currency",
        ivaNet,
      ),
      metric_(
        "DOCUMENT_OPERATING_RESULT",
        "Rentabilidad",
        "Resultado de documentos",
        "Real",
        "Devengo",
        "currency",
        documentOperatingResult,
      ),
      metric_(
        "PLANNED_RECURRING_RESULT",
        "Rentabilidad",
        "Resultado recurrente planificado",
        "Planificado",
        "Calendario recurrente",
        "currency",
        plannedRecurringResult,
      ),
      metric_(
        "OPERATING_RESULT",
        "Rentabilidad",
        "Resultado operativo real / proyectado",
        "Combinado",
        "Devengo o planificación",
        "currency",
        operatingResult,
      ),
      metric_(
        "OPERATING_MARGIN",
        "Rentabilidad",
        "Margen operativo real / proyectado",
        "Combinado",
        "Devengo o planificación",
        "percentage",
        operatingMargin,
        "average",
      ),
    ];
  }

  function ensureSheetSize_(sheet, rowCount, columnCount) {
    if (sheet.getMaxRows() < rowCount) {
      sheet.insertRowsAfter(sheet.getMaxRows(), rowCount - sheet.getMaxRows());
    }
    if (sheet.getMaxColumns() < columnCount) {
      sheet.insertColumnsAfter(
        sheet.getMaxColumns(),
        columnCount - sheet.getMaxColumns(),
      );
    }
  }

  function writeMatrix_(sheet, timeline, metrics, generatedAt) {
    const monthHeaders = timeline.months.map(
      (month) => new Date(month.getFullYear(), month.getMonth(), 1),
    );
    const headers = METADATA_HEADERS.concat(monthHeaders, [
      "Total",
      "Promedio Mensual",
    ]);
    const rows = metrics.map((metric) => {
      const total = aggregateMetric_(metric, timeline.currentMonthIndex);
      const valuesForAverage = metric.values
        .filter(
          (value) =>
            value !== null && value !== "" && Number.isFinite(Number(value)),
        )
        .map(Number);
      const average =
        metric.aggregation === "current"
          ? total
          : valuesForAverage.length === 0
            ? 0
            : valuesForAverage.reduce((sum, value) => sum + value, 0) /
              valuesForAverage.length;
      return [
        metric.id,
        metric.group,
        metric.label,
        metric.scenario,
        metric.criterion,
        metric.unit,
      ].concat(metric.values, [total, average]);
    });

    ensureSheetSize_(sheet, rows.length + 3, headers.length);
    sheet.clear();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    sheet
      .getRange(rows.length + 3, 1, 1, 6)
      .setValues([
        [
          "MATRIX_METADATA",
          "Sistema",
          `Generada: ${generatedAt.toISOString()}`,
          `Histórico: ${timeline.historicalMonths} meses`,
          `Previsión: ${timeline.forecastMonths} meses`,
          "v2",
        ],
      ]);

    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(METADATA_HEADERS.length);
    const headerStyle =
      typeof Styles !== "undefined" && Styles.headers && Styles.headers.default
        ? Styles.headers.default
        : { background: "#007da5", foreground: "#ffffff", weight: "bold" };
    const currencySymbol =
      typeof SettingsReader !== "undefined" &&
      typeof SettingsReader.get === "function"
        ? SettingsReader.get("currency_symbol", null)
        : null;
    const currencyFormat =
      typeof Styles !== "undefined" &&
      typeof Styles.getCurrencyFormat === "function"
        ? Styles.getCurrencyFormat(currencySymbol)
        : "#,##0.00 €";
    const formats =
      typeof Styles !== "undefined" && Styles.format
        ? Object.assign({}, Styles.format, { currency: currencyFormat })
        : {
            monthYear: "mmm-yy",
            number: "#,##0.00",
            percentage: "0.00%",
            currency: currencyFormat,
          };

    sheet
      .getRange(1, 1, 1, headers.length)
      .setBackground(headerStyle.background)
      .setFontColor(headerStyle.foreground)
      .setFontWeight(headerStyle.weight);
    sheet
      .getRange(1, METADATA_HEADERS.length + 1, 1, timeline.months.length)
      .setNumberFormat(formats.monthYear || "mmm-yy");
    sheet
      .getRange(
        2,
        METADATA_HEADERS.length + 1,
        rows.length,
        timeline.months.length + 2,
      )
      .setNumberFormat(formats.number || "#,##0.00");

    metrics.forEach((metric, index) => {
      if (metric.unit === "percentage") {
        sheet
          .getRange(
            index + 2,
            METADATA_HEADERS.length + 1,
            1,
            timeline.months.length + 2,
          )
          .setNumberFormat(formats.percentage || "0.00%");
      } else if (metric.unit === "currency") {
        sheet
          .getRange(
            index + 2,
            METADATA_HEADERS.length + 1,
            1,
            timeline.months.length + 2,
          )
          .setNumberFormat(formats.currency || "#,##0.00 €");
      } else if (metric.unit === "number") {
        sheet
          .getRange(
            index + 2,
            METADATA_HEADERS.length + 1,
            1,
            timeline.months.length + 2,
          )
          .setNumberFormat(formats.number || "#,##0.00");
      }
    });

    sheet.autoResizeColumns(1, METADATA_HEADERS.length);
    sheet.setColumnWidths(
      METADATA_HEADERS.length + 1,
      timeline.months.length + 2,
      85,
    );
  }

  function build(ss) {
    const cashflowSheetName = getSheetName_(
      "cashflow_engine",
      "Matriz_Cashflow",
    );
    const sheet = ss.getSheetByName(cashflowSheetName);
    if (!sheet) throw new Error(`No existe la hoja ${cashflowSheetName}.`);

    const now = new Date();
    const today = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );
    const timeline = buildTimeline_(
      today,
      SettingsReader.get("company_creation_date"),
      SettingsReader.get("sync_history_months", MIN_HISTORY_MONTHS),
      SettingsReader.get("forecast_horizon", 365),
    );
    const metrics = buildMetrics_(ss, timeline, today);
    writeMatrix_(sheet, timeline, metrics, now);
  }

  const FLOW_KEYWORDS = Object.freeze({
    Financiación: [
      "prestamo",
      "credito",
      "leasing",
      "renting",
      "hipoteca",
      "cuota financ",
      "interes",
      "amortizacion prestamo",
      "capital",
      "aportacion",
      "socio",
      "dividendo",
      "linea de credito",
      "poliza de credito",
    ],
    Inversión: [
      "inversion",
      "activo fijo",
      "inmovilizado",
      "maquinaria",
      "mobiliario",
      "vehiculo",
      "reforma",
      "obra",
      "adquisicion",
      "equipo informatico",
      "hardware",
      "licencia perpetua",
    ],
  });

  function normalizeText_(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function inferFlowType_(concept, category) {
    const text = normalizeText_(concept) + " " + normalizeText_(category);
    const includesKeyword = (type) =>
      FLOW_KEYWORDS[type].some((keyword) => text.indexOf(keyword) !== -1);
    if (includesKeyword("Financiación")) return "Financiación";
    if (includesKeyword("Inversión")) return "Inversión";
    return "Operativo";
  }

  function reclassifySheet_(ss, sheetName) {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) return { updated: 0, details: [] };

    const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, 15);
    const values = range.getValues();
    const details = [];
    let updated = 0;

    values.forEach((row) => {
      const concept = row[MASTER_COLS.CONCEPTO];
      if (concept === "" || concept == null) return;
      if (
        row[MASTER_COLS.TIPO_FLUJO] !== "" &&
        row[MASTER_COLS.TIPO_FLUJO] != null
      )
        return;
      const inferred = inferFlowType_(concept, row[MASTER_COLS.CATEGORIA]);
      row[MASTER_COLS.TIPO_FLUJO] = inferred;
      updated++;
      details.push(`${concept} → ${inferred}`);
    });

    if (updated > 0) range.setValues(values);
    return { updated, details };
  }

  function classifyFlowTypes(ss) {
    const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
    return {
      gastos: reclassifySheet_(
        spreadsheet,
        getSheetName_("fixed_expenses", "Gastos Fijos"),
      ),
      ingresos: reclassifySheet_(
        spreadsheet,
        getSheetName_("recurring_income", "Ingresos Recurrentes"),
      ),
    };
  }

  return Object.freeze({
    build,
    classifyFlowTypes,
    isChargeMonth: isChargeMonth_,
    buildBalanceSeries: buildBalanceSeries_,
    buildAnchoredBalanceSeries: buildAnchoredBalanceSeries_,
    buildTimeline: buildTimeline_,
    buildTeamCostSeries: buildTeamCostSeries_,
    dashboardMetricIds: Object.freeze([
      "MATRIX_COBROS",
      "MATRIX_PAGOS",
      "MATRIX_SALDO_ANTERIOR",
      "MATRIX_SALDO",
    ]),
  });
})();
