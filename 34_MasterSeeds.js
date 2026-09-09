/**
 * 34_MasterSeeds.js
 * Nivel: Configuración / Datos Iniciales
 * Responsabilidad: Catálogo declarativo de las semillas (datos iniciales) para las hojas maestras.
 * Patrón: Namespace (IIFE) para aislar los datos iniciales del ámbito global.
 */

const MasterSeeds = (function() {

  const FIXED_EXPENSES_SEEDS = Object.freeze([
    Object.freeze(["SÍ", "RLC", "Laboral y Seguridad Social", "Seguridad Social", "Mensual", "Enero", 30, 1450, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Recibo de liquidación de cotizaciones.", "Importe orientativo.", "Operativo"]),
    Object.freeze(["SÍ", "Alquiler oficina", "Inmuebles", "Arrendador oficina", "Mensual", "Enero", 5, 1200, 0.21, 0, "[FORMULA]", "Transferencia", "Alquiler mensual del despacho.", "Revisar actualización anual.", "Operativo"]),
    Object.freeze(["SÍ", "Gestoría fiscal", "Servicios profesionales", "Gestoría de confianza", "Mensual", "Enero", 10, 250, 0.21, 0.15, "[FORMULA]", "Domiciliación bancaria", "Asesoramiento contable y fiscal.", "", "Operativo"]),
    Object.freeze(["SÍ", "Seguro responsabilidad civil", "Seguros", "Aseguradora profesional", "Anual", "Marzo", 15, 480, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Póliza anual de responsabilidad civil.", "Renovar antes del vencimiento.", "Operativo"]),
    Object.freeze(["SÍ", "Software de gestión", "Tecnología", "Proveedor SaaS", "Mensual", "Enero", 1, 89, 0.21, 0, "[FORMULA]", "Tarjeta de crédito", "Licencia principal de gestión financiera.", "", "Operativo"]),
    Object.freeze(["NO", "Mantenimiento informático", "Tecnología", "Servicio técnico", "Trimestral", "Febrero", 20, 300, 0.21, 0, "[FORMULA]", "Transferencia", "Bolsa de soporte y mantenimiento.", "Activar cuando sea necesario.", "Operativo"]),
    Object.freeze(["SÍ", "Seguro multirriesgo", "Seguros", "Aseguradora oficina", "Anual", "Junio", 10, 650, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Cobertura multirriesgo del local.", "Revisar coberturas cada renovación.", "Operativo"])
  ]);

  const RECURRING_INCOME_SEEDS = Object.freeze([
    Object.freeze(["SÍ", "Iguala mensual asesoría", "Servicios profesionales", "Cliente asesoría", "Mensual", "Enero", 1, 500, 0.21, 0.15, "[FORMULA]", "Transferencia", "Servicio recurrente de asesoramiento.", "Revisar condiciones anualmente.", "Operativo"]),
    Object.freeze(["SÍ", "Suscripción SaaS Pro", "Tecnología", "Cliente SaaS Pro", "Mensual", "Enero", 15, 99, 0.21, 0, "[FORMULA]", "Stripe", "Suscripción mensual al plan Pro.", "", "Operativo"]),
    Object.freeze(["SÍ", "Alquiler subarrendado", "Inmuebles", "Arrendatario local", "Mensual", "Enero", 5, 300, 0.21, 0.19, "[FORMULA]", "Domiciliación bancaria", "Ingreso por subarrendamiento de espacio.", "Revisar contrato y retención.", "Operativo"])
  ]);

  const BANKS_SEEDS = Object.freeze([
    Object.freeze(["Cuenta Operativa Demo", "ES00 0000 0000 0000 0000 0000", 18500, "Cobros y pagos", ""]),
    Object.freeze(["Cuenta Reserva", "ES11 1111 1111 1111 1111 1111", 12000, "Colchón de tesorería", ""]),
    Object.freeze(["Cuenta Impuestos", "ES22 2222 2222 2222 2222 2222", 4500, "Reservas fiscales", ""])
  ]);

  const TEAM_SEEDS = Object.freeze([
    Object.freeze(["Alba Martín", "14/02/2022", 2400, 0.31, "[FORMULA_COSTE]", "[FORMULA_PROVISION]", ""]),
    Object.freeze(["Bruno Sánchez", "01/06/2023", 2100, 0.31, "[FORMULA_COSTE]", "[FORMULA_PROVISION]", "Media jornada."]),
    Object.freeze(["Carla Ruiz", "10/09/2024", 2800, 0.31, "[FORMULA_COSTE]", "[FORMULA_PROVISION]", ""])
  ]);

  const BALANCE_ADJUSTMENTS_SEEDS = Object.freeze([
    Object.freeze(["01/01/2026", "Aportación inicial socios", 10000, "Capital", "", "Financiación"])
  ]);

  const INVENTORY_SEEDS = Object.freeze([
    Object.freeze(["31/01/2026", 8100, 100, "PMP", "Cierre inicial"])
  ]);

  // Exponemos un mapa de las semillas por su clave de hoja
  return Object.freeze({
    fixed_expenses: FIXED_EXPENSES_SEEDS,
    recurring_income: RECURRING_INCOME_SEEDS,
    banks: BANKS_SEEDS,
    team: TEAM_SEEDS,
    balance_adjustments: BALANCE_ADJUSTMENTS_SEEDS,
    inventory: INVENTORY_SEEDS
  });
})();