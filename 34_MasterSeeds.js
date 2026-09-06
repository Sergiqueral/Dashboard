/** Datos iniciales declarativos de las hojas maestras. */
const FIXED_EXPENSES_SEEDS = Object.freeze([
  Object.freeze(["SÍ", "RLC", "Laboral y Seguridad Social", "Seguridad Social", "Mensual", "Enero", 30, 1450, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Recibo de liquidación de cotizaciones.", "Importe orientativo."]),
  Object.freeze(["SÍ", "Alquiler oficina", "Inmuebles", "Arrendador oficina", "Mensual", "Enero", 5, 1200, 0.21, 0, "[FORMULA]", "Transferencia", "Alquiler mensual del despacho.", "Revisar actualización anual."]),
  Object.freeze(["SÍ", "Gestoría fiscal", "Servicios profesionales", "Gestoría de confianza", "Mensual", "Enero", 10, 250, 0.21, 0.15, "[FORMULA]", "Domiciliación bancaria", "Asesoramiento contable y fiscal.", ""]),
  Object.freeze(["SÍ", "Seguro responsabilidad civil", "Seguros", "Aseguradora profesional", "Anual", "Marzo", 15, 480, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Póliza anual de responsabilidad civil.", "Renovar antes del vencimiento."]),
  Object.freeze(["SÍ", "Software de gestión", "Tecnología", "Proveedor SaaS", "Mensual", "Enero", 1, 89, 0.21, 0, "[FORMULA]", "Tarjeta de crédito", "Licencia principal de gestión financiera.", ""]),
  Object.freeze(["NO", "Mantenimiento informático", "Tecnología", "Servicio técnico", "Trimestral", "Febrero", 20, 300, 0.21, 0, "[FORMULA]", "Transferencia", "Bolsa de soporte y mantenimiento.", "Activar cuando sea necesario."]),
  Object.freeze(["SÍ", "Seguro multirriesgo", "Seguros", "Aseguradora oficina", "Anual", "Junio", 10, 650, 0, 0, "[FORMULA]", "Domiciliación bancaria", "Cobertura multirriesgo del local.", "Revisar coberturas cada renovación."])
]);

const RECURRING_INCOME_SEEDS = Object.freeze([
  Object.freeze(["SÍ", "Iguala mensual asesoría", "Servicios profesionales", "Cliente asesoría", "Mensual", "Enero", 1, 500, 0.21, 0.15, "[FORMULA]", "Transferencia", "Servicio recurrente de asesoramiento.", "Revisar condiciones anualmente."]),
  Object.freeze(["SÍ", "Suscripción SaaS Pro", "Tecnología", "Cliente SaaS Pro", "Mensual", "Enero", 15, 99, 0.21, 0, "[FORMULA]", "Stripe", "Suscripción mensual al plan Pro.", ""]),
  Object.freeze(["SÍ", "Alquiler subarrendado", "Inmuebles", "Arrendatario local", "Mensual", "Enero", 5, 300, 0.21, 0.19, "[FORMULA]", "Domiciliación bancaria", "Ingreso por subarrendamiento de espacio.", "Revisar contrato y retención."])
]);
