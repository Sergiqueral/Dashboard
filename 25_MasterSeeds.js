/**
 * 25_MasterSeeds.js
 * Nivel: Datos / Semillas y Muestra (Principio 2: Datos de Muestra / Demo)
 * Responsabilidad: Catálogo declarativo de semillas sintéticas para pruebas y modo demo.
 * Patrón: Namespace (IIFE) para aislar los datos iniciales del ámbito global.
 */

const MasterSeeds = (function () {

  const FIXED_EXPENSES_SEEDS = Object.freeze([
    Object.freeze(["NO", "RLC", "Laboral y Seguridad Social", "Operativo", "Seguridad Social", "Mensual", "Enero", 30, 1450, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Cuenta Operativa Demo", "Referencia manual desactivada: Equipo ya incorpora la Seguridad Social empresarial y activarla duplicaría el coste."]),
    Object.freeze(["SÍ", "Alquiler oficina", "Gastos de Funcionamiento", "Operativo", "Arrendador oficina", "Mensual", "Enero", 5, 1200, 0.21, 0, "[FORMULA]", "Transferencia", "Cuenta Operativa Demo", "Alquiler mensual del local/despacho (OPEX)."]),
    Object.freeze(["SÍ", "Gestoría y Asesoría Fiscal", "Gastos de Funcionamiento", "Operativo", "Gestoría de confianza", "Mensual", "Enero", 10, 250, 0.21, 0.15, "[FORMULA]", "Domiciliación bancaria", "Cuenta Operativa Demo", "Servicios profesionales y asesoramiento tributario (OPEX)."]),
    Object.freeze(["SÍ", "Software de Gestión ERP & Cloud", "Gastos de Funcionamiento", "Operativo", "Proveedor ERP Cloud", "Mensual", "Enero", 1, 89, 0.21, 0, "[FORMULA]", "Tarjeta de crédito", "Tarjeta de crédito empresa", "ERP en la nube y suscripciones tecnológicas (OPEX)."]),
    Object.freeze(["SÍ", "Seguro responsabilidad civil", "Gastos de Funcionamiento", "Operativo", "Aseguradora profesional", "Anual", "Marzo", 15, 480, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Cuenta Operativa Demo", "Póliza anual de responsabilidad civil obligatoria (OPEX)."]),
    Object.freeze(["SÍ", "Suministros directos y consumibles", "Coste de Ventas", "Operativo", "Distribuidor industrial", "Mensual", "Enero", 15, 600, 0.21, 0, "[FORMULA]", "Transferencia", "Cuenta Operativa Demo", "Costes directos vinculados a la prestación del servicio / venta (COGS)."]),
    Object.freeze(["SÍ", "Intereses y comisiones de financiación", "Gastos Financieros", "Financiación", "Banco principal", "Mensual", "Enero", 28, 120, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Cuenta Operativa Demo", "Gastos adicionales por intereses de póliza o préstamo (Financiación)."]),
    Object.freeze(["NO", "Mantenimiento informático", "Gastos de Funcionamiento", "Operativo", "Servicio técnico", "Trimestral", "Febrero", 20, 300, 0.21, 0, "[FORMULA]", "Transferencia", "Cuenta Operativa Demo", "Bolsa de soporte y mantenimiento. Activar cuando sea necesario."])
  ]);

  const RECURRING_INCOME_SEEDS = Object.freeze([
    Object.freeze(["SÍ", "Iguala mensual asesoría", "Servicios profesionales", "Operativo", "Cliente asesoría", "Mensual", "Enero", 1, 500, 0.21, 0.15, "[FORMULA]", "Transferencia", "Cuenta Operativa Demo", "Servicio recurrente de asesoramiento. Revisar condiciones anualmente."]),
    Object.freeze(["SÍ", "Suscripción SaaS Pro", "Tecnología", "Operativo", "Cliente SaaS Pro", "Mensual", "Enero", 15, 99, 0.21, 0, "[FORMULA]", "Stripe", "Stripe", "Suscripción mensual al plan Pro."]),
    Object.freeze(["SÍ", "Alquiler subarrendado", "Inmuebles", "Operativo", "Arrendatario local", "Mensual", "Enero", 5, 300, 0.21, 0.19, "[FORMULA]", "Domiciliación bancaria", "Cuenta Operativa Demo", "Ingreso por subarrendamiento de espacio. Revisar contrato y retención."])
  ]);

  const BANKS_SEEDS = Object.freeze([
    Object.freeze(["SÍ", "Cuenta Operativa Demo", "Cuenta Bancaria", "ES00 0000 0000 0000 0000 0000", "", 18500, "Operativo (cobros y pagos)", ""]),
    Object.freeze(["SÍ", "Cuenta Reserva", "Cuenta Bancaria", "ES11 1111 1111 1111 1111 1111", "", 12000, "Reserva / Colchón", "Colchón de tesorería."]),
    Object.freeze(["SÍ", "Cuenta Impuestos", "Cuenta Bancaria", "ES22 2222 2222 2222 2222 2222", "", 4500, "Impuestos", "Reservas fiscales."]),
    Object.freeze(["SÍ", "Caja de la oficina", "Caja Física", "—", "", 350, "Operativo (cobros y pagos)", "Efectivo para pequeños gastos."]),
    Object.freeze(["SÍ", "Stripe", "Pasarela de Pago", "acct_demo_stripe", "", 980, "Operativo (cobros y pagos)", "Saldo pendiente de transferir al banco."]),
    Object.freeze(["SÍ", "Tarjeta de crédito empresa", "Tarjeta de Crédito", "**** 4321", "", -640, "Operativo (cobros y pagos)", "Saldo dispuesto pendiente de liquidar (en negativo)."])
  ]);

  const TEAM_SEEDS = Object.freeze([
    Object.freeze(["SÍ", "Alba Martín", "Administración", "Indefinido", "Completa", 40, "14/02/2022", "", 2400, 0.31, 1890, "[FORMULA_COSTE]", "[FORMULA_HORA]", 23, "[FORMULA_PROVISION]", "", "2", 2400, "NO", "Junio", "Diciembre", 0, 20, 0, "[FORMULA_EXTRA]", "[FORMULA_HORAS_EXTRA]"]),
    Object.freeze(["SÍ", "Bruno Sánchez", "Producción / Operaciones", "Indefinido", "Parcial", 20, "01/06/2023", "", 1050, 0.31, 860, "[FORMULA_COSTE]", "[FORMULA_HORA]", 23, "[FORMULA_PROVISION]", "Media jornada.", "2", 1050, "SÍ", "Junio", "Diciembre", 0, 15, 0, "[FORMULA_EXTRA]", "[FORMULA_HORAS_EXTRA]"]),
    Object.freeze(["SÍ", "Carla Ruiz", "Comercial", "Temporal", "Completa", 40, "10/09/2024", "", 2800, 0.31, 2150, "[FORMULA_COSTE]", "[FORMULA_HORA]", 23, "[FORMULA_PROVISION]", "", "2", 2800, "NO", "Junio", "Diciembre", 4, 25, 120, "[FORMULA_EXTRA]", "[FORMULA_HORAS_EXTRA]"]),
    Object.freeze(["NO", "Daniel Vega", "Tecnología", "Temporal", "Completa", 40, "01/03/2024", "30/06/2025", 2500, 0.31, 1950, "[FORMULA_COSTE]", "[FORMULA_HORA]", 23, "[FORMULA_PROVISION]", "Baja: fin de contrato. Computa solo hasta su fecha de baja.", "2", 2500, "NO", "Junio", "Diciembre", 0, 20, 0, "[FORMULA_EXTRA]", "[FORMULA_HORAS_EXTRA]"])
  ]);

  const BALANCE_ADJUSTMENTS_SEEDS = Object.freeze([
    Object.freeze(["01/01/2026", "Aportación inicial socios", "Aportación de Socios", "Financiación", "", "Cuenta Operativa Demo", 10000, "Capital inicial. Origen en blanco = entra dinero de fuera del sistema."]),
    Object.freeze(["05/01/2026", "Traspaso a caja de la oficina", "Traspaso Interno", "Operativo", "Cuenta Operativa Demo", "Caja de la oficina", 350, "Efectivo para gastos menores. Origen y destino rellenos = no altera la caja total."]),
    Object.freeze(["15/01/2026", "Desembolso / Retiro a propietarios", "Retribución Socios", "Financiación", "Cuenta Operativa Demo", "", 1500, "Gastos adicionales de tesorería: desembolsos en efectivo a los propietarios."]),
    Object.freeze(["31/01/2026", "Liquidación tarjeta de crédito", "Traspaso Interno", "Operativo", "Cuenta Operativa Demo", "Tarjeta de crédito empresa", 640, "Pago del saldo dispuesto de la tarjeta."])
  ]);

  const INVENTORY_SEEDS = Object.freeze([
    Object.freeze(["31/01/2026", 8100, 100, "[FORMULA_INVENTARIO]", "PMP", "Cierre inicial"])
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