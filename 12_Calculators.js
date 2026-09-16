/**
 * 12_Calculators.js
 * Nivel: Capa de Aplicación (Lógica de Negocio Financiera)
 * Responsabilidad: Centralizar los cálculos financieros puros (Base, IVA, Totales, Signos).
 * Patrón: Namespace (IIFE) para agrupar lógica de negocio y evitar contaminación global.
 */

const Calculators = (function () {
  /**
   * Calcula Base, IVA y Total respetando los signos originales del ERP.
   * Las ventas y compras conservan su signo; los abonos se fuerzan a negativo.
   *
   * @param {number|string} rawTotal - El total bruto extraído del proveedor.
   * @param {number|string} rawTax - El importe del impuesto extraído del proveedor.
   * @param {string} kind - Categoría del documento ("sales", "purchases", "refunds", "expenses").
   * @return {Object} Diccionario con { base, tax, total } matemáticamente correctos.
   */
  function calculateCanonicalFinancials(rawTotal, rawTax, kind) {
    const normalizeNum =
      typeof Converters !== "undefined" && Converters.normalizeNumber
        ? Converters.normalizeNumber
        : (val, fb) => {
            if (val != null && val !== "") {
              const num = Number(val);
              if (Number.isFinite(num)) return num;
            }
            const f = Number(fb);
            return Number.isFinite(f) ? f : 0;
          };

    let total = normalizeNum(rawTotal, 0);
    // Asumimos que los "gastos" (expenses) puros no desgranan IVA en este sistema
    let tax = kind === "expenses" ? 0 : normalizeNum(rawTax, 0);

    // CORRECCIÓN DE SIGNOS MIXTOS: Si el ERP envía el total negativo pero el IVA positivo (o viceversa)
    if (total < 0 && tax > 0) tax = -tax;
    if (total > 0 && tax < 0) tax = -tax;

    // REGLA DE NEGOCIO: Los abonos ("refunds") SIEMPRE restan en el sistema, sea cual sea el signo del ERP
    if (kind === "refunds" && total > 0) {
      total = -total;
      tax = -tax;
    }

    // CÁLCULO DE BASE: La base imponible es la diferencia entre el total y el impuesto
    const base = kind === "expenses" ? total : total - tax;

    return {
      base,
      tax,
      total,
    };
  }

  // Exponemos únicamente la función principal del módulo
  return Object.freeze({
    calculateCanonicalFinancials,
  });
})();

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.Calculators = Calculators;
}
