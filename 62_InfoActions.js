/**
 * ============================================================================
 * 62_InfoActions.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Gestión del diálogo interactivo de Información, generación
 * y actualización completa de la hoja de Instrucciones, y visualización del desarrollador.
 * Patrón: Namespace (IIFE) + Puentes Globales para Google Apps Script.
 * ============================================================================
 */

const InfoActions = (function () {
  function getSafeUi_() {
    try {
      return SpreadsheetApp.getUi();
    } catch (e) {
      return null;
    }
  }

  function getDeveloperInfo_() {
    const fallback = {
      name: "Sergio Queral Tolos",
      brand: "SERVEIX / Gorila",
      email: "info@serveix.me",
      website: "https://www.serveix.me",
      version:
        typeof CONFIG !== "undefined" && CONFIG.version
          ? CONFIG.version
          : "2.1.0",
      description:
        "Soluciones que sirven, automatización e integración para Google.",
    };

    let info = Object.assign({}, fallback);
    if (typeof CONFIG !== "undefined" && CONFIG.developer) {
      info = Object.assign(info, CONFIG.developer);
    }

    const activeProv =
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.getActiveProvider === "function"
        ? ProviderGateway.getActiveProvider()
        : null;

    const partner =
      typeof CONFIG !== "undefined" && CONFIG.partner
        ? CONFIG.partner
        : activeProv
          ? activeProv.partner
          : null;
    const commInfo = activeProv ? activeProv.commercial || null : null;

    const isUnlocked =
      activeProv &&
      typeof ProviderGateway !== "undefined" &&
      ProviderGateway.isProviderUnlocked
        ? ProviderGateway.isProviderUnlocked(activeProv.id)
        : true;

    info.hasActiveProvider = Boolean(activeProv);
    info.activeProvider = activeProv;
    info.partner = partner;
    info.isUnlocked = isUnlocked;
    info.checkoutUrl =
      (commInfo && commInfo.checkoutUrl) || "https://www.serveix.me";
    info.providerPrice = (commInfo && commInfo.price) || "10 €";
    info.licenseType =
      (commInfo && commInfo.licenseType) ||
      "Licencia comercial con actualizaciones";
    info.partnerBadge =
      (commInfo && commInfo.partnerBadge) || (partner ? partner.badge : "");
    info.systemApproval =
      (commInfo && commInfo.systemApproval) ||
      "Desarrollo independiente de SERVEIX · Soporte directo";
    info.legalNotice =
      (commInfo && commInfo.legalNotice) ||
      (partner
        ? partner.legalNotice
        : "Aviso legal: Esta plantilla de Google Sheets ha sido desarrollada de forma independiente por SERVEIX.");

    return info;
  }

  const INSTRUCTIONS_MANUAL = Object.freeze([
    {
      sectionTitle: "1. INSTALACIÓN Y SEGURIDAD DEL SISTEMA",
      sectionIcon: "🚀",
      badge: "PUESTA EN MARCHA",
      headers: [
        "Componente / Concepto",
        "¿Qué hace y cómo funciona?",
        "Buenas Prácticas y Consejos",
      ],
      rows: [
        [
          "🚀 Instalación del Dashboard",
          "Se ejecuta desde el menú '📊 Panel financiero' > '🚀 Instalar dashboard'. Crea y configura automáticamente todas las hojas necesarias (Ajustes, Dashboard, Cálculos, etc.) sin interferir con otras hojas del documento.",
          "Solo se ejecuta la primera vez. Si el sistema ya está instalado, te ofrecerá reparar o reconfigurar de manera segura sin sobreescribir datos.",
        ],
        [
          "🔒 Contraseña Maestra (Superadmin)",
          "Durante la instalación se solicita crear una contraseña de administrador. Protege las acciones críticas del submenú 'Superadmin' (Desinstalar, Limpiar datos, Restablecer formato).",
          "No se guarda en ninguna celda visible: reside en las propiedades protegidas del script ('SystemProperties'). Evita que usuarios no autorizados borren datos por error.",
        ],
        [
          "🛡️ Protección de Hojas y Fórmulas",
          "Las hojas de base de datos importadas ('Ventas', 'Compras', etc.) y la hoja de 'Cálculos' quedan protegidas para asegurar la integridad de las fórmulas matriciales.",
          "Nunca desprotejas manualmente las hojas del sistema; si necesitas añadir datos adicionales, utiliza las hojas editables ('Gastos Fijos', 'Bancos', 'Ajustes').",
        ],
      ],
    },
    {
      sectionTitle:
        "2. CONEXIÓN CON TU ERP (CATÁLOGO DE CONECTORES Y EXTENSIONES)",
      sectionIcon: "🔌",
      badge: "PLANES Y CONECTIVIDAD",
      headers: [
        "Modelo / Módulo",
        "Características y Alcance",
        "Precios y Activación",
      ],
      rows: [
        [
          "🌱 Versión Base (Modo Limpio o Demo)",
          "100% Funcional sin coste. Permite usar el Dashboard introduciendo manualmente los registros en las hojas operativas ('Gastos Fijos', 'Bancos', etc.) o cargando datos de prueba simulados (Mock ERP).",
          "Gratis para siempre. Incluye todo el motor financiero, matriz de cashflow, métricas de solvencia, Runway y semáforos.",
        ],
        [
          "🔌 Módulos y Conectores ERP (SERVEIX)",
          "Conexión directa mediante API para sincronizar facturas emitidas, compras, abonos, cobros, pagos y vencimientos en tiempo real mediante módulos conectores desarrollados por SERVEIX.",
          "10 € (Licencia comercial de SERVEIX · Pago único de por vida con actualizaciones). Conectores desarrollados de forma independiente por SERVEIX.",
        ],
        [
          "🛒 Compra y Activación de Licencias",
          "Adquiere las licencias de conectores en https://www.serveix.me. Tras el pago recibirás tu clave para activarla en el menú '🚀 Conectores ERP y Ofertas' o en el panel de Información.",
          "Desarrollado por Sergio Queral Tolos (SERVEIX). Web: www.serveix.me | Contacto: soporte@serveix.me.",
        ],
        [
          "⚖️ Independencia y aviso legal",
          "Esta plantilla y sus conectores son creaciones propias e independientes de SERVEIX. Los proveedores de ERPs o software de gestión no son responsables del desarrollo, datos ni soporte técnico de esta plantilla.",
          "Cualquier consulta, incidencia o soporte técnico es gestionado exclusivamente por SERVEIX a través de soporte@serveix.me.",
        ],
        [
          "📦 Migración entre versiones (1 Clic)",
          "Si en el futuro descargas una nueva versión o plantilla (/copy) del Dashboard, puedes importar todos tus datos manuales desde 'Superadmin' > 'Migrar datos desde otro Dashboard'.",
          "Solo pegas el enlace de tu hoja anterior y el sistema transfiere Gastos Fijos, Bancos, Equipo y Ajustes en 3 segundos sin copiar a mano.",
        ],
        [
          "🔁 Sincronización continua",
          "Con un conector ERP activado, ejecuta 'Sincronizar datos' en el menú superior para actualizar las bases de datos contables en cuestión de segundos.",
          "Recomendado ejecutar al iniciar la jornada o tras contabilizar facturas y cobros en tu programa de facturación.",
        ],
      ],
    },
    {
      sectionTitle: "3. GUÍA DE BOTONES Y MENÚ '📊 PANEL FINANCIERO'",
      sectionIcon: "🖱️",
      badge: "OPERATIVA DIARIA",
      headers: [
        "Botón / Opción del Menú",
        "¿Para qué sirve exactamente?",
        "Resultado esperado en el libro",
      ],
      rows: [
        [
          "📈 Actualizar Dashboard",
          "Fuerza el recálculo completo de todas las métricas del motor ('07_Engine.js') y refresca visualmente las tarjetas, semáforos y listas del Dashboard.",
          "Úsalo tras añadir gastos fijos, nóminas en 'Equipo' o saldos en 'Bancos' para que los KPIs reflejen los cambios al instante.",
        ],
        [
          "🗂️ Clasificar Tipo de Flujo",
          "Analiza automáticamente los conceptos de las hojas 'Gastos Fijos' e 'Ingresos Recurrentes' y asigna si corresponden a flujo Operativo, de Inversión o de Financiación.",
          "Asegura que el cálculo de la 'Matriz_Cashflow' y el EBITDA no se distorsionen con gastos financieros o de capital.",
        ],
        [
          "🔑 Conectar ERP / Activar Licencia",
          "Permite introducir la clave de licencia adquirida por 10 € en www.serveix.me para activar la conexión API con tu software ERP.",
          "Una vez activada, la opción actualiza el menú y habilita la sincronización automática de por vida.",
        ],
        [
          "🔀 Cambiar / Conectar Proveedor",
          "Permite modificar la API Key de tu ERP o alternar entre el entorno de pruebas (Mock) y tu cuenta real conectada.",
          "Valida las credenciales antes de guardar y te pregunta si deseas sincronizar de inmediato.",
        ],
        [
          "🛠️ Reparar Hojas (Superadmin)",
          "Restaura fórmulas borradas, cabeceras alteradas y rangos con nombre del sistema que hayan podido sufrir manipulaciones accidentales.",
          "NO borra tus datos: respeta completamente tus registros manuales y vuelve a dejar las fórmulas operativas.",
        ],
        [
          "🖌️ Restablecer Formato (Superadmin)",
          "Vuelve a aplicar los colores corporativos, bordes, tamaños de fuente y alineaciones originales según la guía de estilo ('02_Styles.js').",
          "Muy útil si alguien ha pegado celdas con formatos externos de Excel o estilos rotos.",
        ],
        [
          "📦 Migrar datos desde otro Dashboard (Superadmin)",
          "Transfiere automáticamente las tablas manuales y configuraciones de una versión o copia anterior del Dashboard.",
          "Asistente en 1 clic: solo introduce el enlace de la hoja previa y los datos se vuelcan sin tocar fórmulas.",
        ],
        [
          "🧹 Limpiar Datos (Superadmin)",
          "Elimina permanentemente los registros de las hojas de datos importados ('Ventas', 'Compras', etc.) respetando la estructura y tus hojas manuales.",
          "Requiere confirmación escrita explícita para evitar pérdidas involuntarias.",
        ],
        [
          "🗑️ Desinstalar dashboard (Superadmin)",
          "Elimina las hojas del sistema, desprotege el archivo y resetea las propiedades internas, dejando el libro en su estado previo.",
          "Acción de máxima seguridad: requiere contraseña de administrador y confirmación de seguridad.",
        ],
        [
          "ℹ️ Información y ayuda",
          "Abre el diálogo modal con acceso rápido a esta guía de instrucciones, opciones de activación y contacto de SERVEIX.",
          "Puedes llamarlo tanto desde el menú superior como desde el botón gráfico de la hoja.",
        ],
      ],
    },
    {
      sectionTitle: "4. INTERPRETACIÓN DE MÉTRICAS DEL DASHBOARD",
      sectionIcon: "📊",
      badge: "ANÁLISIS FINANCIERO",
      headers: [
        "Indicador / Métrica",
        "¿Cómo se calcula y qué significa?",
        "Cómo interpretarlo y Semáforos",
      ],
      rows: [
        [
          "💵 Saldo Real Tesorería",
          "Suma de todos los saldos registrados en las cuentas de la hoja 'Bancos' más los cobros y pagos bancarios consolidados.",
          "Es la liquidez en cuenta ahora mismo. Debe coincidir con la posición real de tus extractos bancarios.",
        ],
        [
          "⚖️ Posición Neta",
          "Calcula: [Cobros Pendientes de Clientes] - [Pagos Pendientes a Proveedores].",
          "🟢 Positiva: Te deben más de lo que debes a proveedores.\n🔴 Negativa: Tienes más obligaciones a pagar que derechos de cobro.",
        ],
        [
          "🔮 Saldo Tras Pendientes",
          "Simulación: [Saldo Real Tesorería] + [Posición Neta]. Responde a: ¿cuánto dinero quedaría si hoy se cobrase todo y se pagase todo?",
          "Si este valor es negativo, la empresa tiene un déficit estructural de caja a corto plazo que requerirá financiación.",
        ],
        [
          "🛡️ Caja Disponible",
          "Tesorería Real restando la reserva estimada para impuestos del trimestre (IVA devengado - deducible, IRPF Mod. 111 y provisión Sociedades).",
          "🟢 Por encima del mínimo: Caja libre para operar.\n🔴 En peligro: Gastarías dinero que pertenece a la Agencia Tributaria.",
        ],
        [
          "🌊 Liquidez Total",
          "Suma: [Caja Disponible] + [Crédito no dispuesto en pólizas bancarias indicado en Ajustes].",
          "Representa el poder de compra y reacción financiera inmediata ante imprevistos u oportunidades de negocio.",
        ],
        [
          "⏳ Runway (Meses de Colchón)",
          "Meses que la caja disponible puede mantener viva la empresa a ritmo de consumo mensual (gastos fijos + nóminas + compras medias).",
          "🟢 > 3-6 meses: Zona de tranquilidad operativa.\n🟡 1-3 meses: Precaución.\n🔴 < 1 mes: Riesgo crítico de insolvencia.",
        ],
        [
          "🧱 Cobertura de Deudas",
          "Ratio: ([Tesorería Real] + [Cobros Pendientes]) / [Pagos Pendientes].",
          "🟢 >= 1.0 (100%): Todas las deudas registradas están cubiertas.\n🔴 < 0.75: No hay suficiente caja esperada para cumplir compromisos.",
        ],
        [
          "📈 Ventas Netas",
          "Facturación neta acumulada en el ejercicio: [Total Ventas] - [Total Abonos / Devoluciones].",
          "Mide el volumen de negocio real y sirve de denominador para los ratios de rentabilidad operativa.",
        ],
        [
          "💎 Resultado Operativo (EBITDA)",
          "Margen económico de la actividad antes de gastos financieros, amortizaciones e impuestos.",
          "🟢 Positivo: Tu modelo operativo genera beneficio.\n🔴 Negativo: La empresa pierde dinero operando, con independencia de la financiación.",
        ],
        [
          "🎯 Margen Operativo (%)",
          "Porcentaje: [Resultado Operativo] / [Ventas Netas].",
          "Compara directamente contra el 'Objetivo de Margen' definido en la hoja 'Ajustes'. 🟢 Verde si lo supera, 🔴 Rojo si queda por debajo.",
        ],
        [
          "💧 Flujo de Caja del Mes",
          "Cobros reales ingresados en banco en el mes en curso menos pagos reales salidos en el mes (Criterio de caja puro).",
          "A diferencia del beneficio contable, refleja si este mes la cuenta corriente ha engordado o ha adelgazado.",
        ],
        [
          "🏛️ Impuestos Pendientes",
          "Bolsa estimada para liquidaciones tributarias: IVA neto acumulado + Retenciones IRPF nóminas/alquileres + Provisión de Sociedades.",
          "No es dinero del negocio: mantén siempre esta cantidad separada o reservada en tu previsión de tesorería.",
        ],
        [
          "📥 Pendiente de Cobro",
          "Total de facturas emitidas a clientes que aún no han sido cobradas (vencidas o vigentes).",
          "Mide el capital circulante en manos de terceros. Un volumen desmedido exige revisar políticas de cobro.",
        ],
        [
          "⚠️ Morosidad de Clientes",
          "Importe total de facturas emitidas cuya fecha de vencimiento ya ha expirado y siguen sin cobrar.",
          "🟢 0 €: Cartera al día.\n🔴 > 0 €: Deuda vencida. Requiere acción inmediata de reclamación.",
        ],
        [
          "🚨 Ratio de Morosidad (%)",
          "Porcentaje: [Morosidad de Clientes] / [Pendiente de Cobro Total].",
          "🟢 < 5%: Nivel excelente de cobro.\n🟡 5% - 15%: Nivel de alerta.\n🔴 > 15%: Riesgo grave de fallidos e impagados.",
        ],
        [
          "📤 Pendiente de Pago",
          "Obligaciones totales contraídas con proveedores y acreedores pendientes de liquidar.",
          "Controla que las fechas de vencimiento de tus pagos estén alineadas con el calendario de cobros de clientes.",
        ],
      ],
    },
    {
      sectionTitle: "5. GUÍA FISCAL Y TRIBUTARIA (GESTIÓN DE RESERVAS)",
      sectionIcon: "🏛️",
      badge: "IMPUESTOS Y OBLIGACIONES",
      headers: [
        "Impuesto / Modelo",
        "¿Cómo opera y cuándo se liquida?",
        "Regla de Oro y Buenas Prácticas",
      ],
      rows: [
        [
          "🏛️ Provisión Trimestral de Impuestos",
          "El dinero recaudado por IVA o retenido por IRPF no es beneficio de la empresa, sino fondos en depósito de la Agencia Tributaria.",
          "El Dashboard descuenta automáticamente este importe en la tarjeta 'Caja Disponible' para asegurar que jamás gastes el dinero de tus tributos.",
        ],
        [
          "🧾 IVA Trimestral (Modelo 303)",
          "Diferencia entre el IVA devengado (repercutido a clientes en facturas de venta) y el IVA soportado (pagado a proveedores deducible).",
          "Vencimientos: 20 de abril (1T), 20 de julio (2T), 20 de octubre (3T) y 30 de enero (4T). Si facturas a crédito, recuerda que el devengo tributario suele generarse antes del cobro bancario real.",
        ],
        [
          "👥 Retenciones IRPF (Modelos 111 y 115)",
          "Modelo 111: Retenciones a cuenta aplicadas a nóminas de empleados y facturas de profesionales autónomos.\nModelo 115: Retenciones por alquiler de inmuebles de la actividad.",
          "Se liquidan trimestralmente (mismo calendario que el 303). Estas retenciones reducen tu liquidez disponible exactamente en la misma fecha de pago que el IVA.",
        ],
        [
          "🏢 Impuesto sobre Sociedades (Modelos 200 y 202)",
          "Modelo 200: Declaración anual del gravamen del beneficio (23%-25% sobre base imponible positiva) que se presenta entre el 1 y el 25 de julio.\nModelo 202: Pagos fraccionados a cuenta en abril, octubre y diciembre.",
          "Reserva mensualmente en una subcuenta bancaria o provisiona en 'Ajustes' el 20-25% del EBITDA positivo para amortiguar el impacto del pago corporativo anual.",
        ],
        [
          "📅 Calendario Tributario Crítico",
          "Los días 20 de enero, abril, julio y octubre (y el 30 de enero para el 4T) son las fechas en las que el banco adeudará los cargos de Hacienda.",
          "Comprueba 10 días antes del vencimiento la tarjeta 'Impuestos Pendientes' del Dashboard para cotejarla con el borrador de tu asesoría contable.",
        ],
        [
          "🛡️ Criterio de Caja vs Devengo",
          "Salvo que estés expresamente acogido al Régimen Especial de Criterio de Caja (RECC), el IVA y el IRPF se adeudan por la fecha de emisión de la factura, no por la fecha de cobro bancario.",
          "Una morosidad elevada de clientes te obligará a adelantar el IVA a Hacienda antes de haber cobrado la factura. Vigila el semáforo de morosidad.",
        ],
      ],
    },
    {
      sectionTitle: "6. PROCESOS Y RUTINAS DE TRABAJO RECOMENDADAS (WORKFLOWS)",
      sectionIcon: "🔄",
      badge: "RUTINAS DE GESTIÓN",
      headers: [
        "Frecuencia / Rutina",
        "Paso a Paso Operativo",
        "Objetivo y Decisión Financiera",
      ],
      rows: [
        [
          "☀️ Rutina Diaria (5 Minutos)",
          "1. Abre el Dashboard y pulsa 'Sincronizar datos ERP' (si tienes conector) o revisa tus saldos.\n2. Comprueba los semáforos de 'Caja Disponible' y 'Posición Neta'.\n3. Verifica si hay alertas de morosidad en rojo.",
          "Detectar a primera hora si se requiere reclamar cobros o si el saldo bancario real cubre los pagos programados para el día.",
        ],
        [
          "🗓️ Rutina Semanal (15 Minutos)",
          "1. Actualiza en la hoja 'Bancos' los saldos consolidados de tus cuentas.\n2. Revisa las facturas en 'Ventas' vencidas hace más de 15 días y activa reclamación.\n3. Planifica los pagos a proveedores de la siguiente semana según el saldo tras pendientes.",
          "Evitar tensiones de liquidez a 7-15 días vista y mantener la morosidad por debajo del umbral del 5%.",
        ],
        [
          "🌙 Cierre Mensual (30 Minutos)",
          "1. Registra en la hoja 'Equipo' los costes de nóminas y Seguridad Social del mes.\n2. Revisa la hoja 'Gastos Fijos' para confirmar si hay nuevas suscripciones o bajas.\n3. Pulsa '🗂️ Clasificar Tipo de Flujo' en el menú.\n4. Analiza la métrica 'Runway' y la 'Matriz_Cashflow'.",
          "Conocer el EBITDA real del mes, confirmar si la empresa ha generado o quemado caja operativa y anticipar necesidades de póliza o crédito.",
        ],
        [
          "📋 Cierre Trimestral Fiscal (1 Hora)",
          "1. Ejecuta una sincronización completa del trimestre.\n2. Compara el importe de la tarjeta 'Impuestos Pendientes' con el borrador de liquidación de tu gestor (Modelos 303 y 111).\n3. Tras el cargo bancario de Hacienda del día 20, verifica el nuevo saldo de caja libre.",
          "Cero sobresaltos con Hacienda. Asegurar que tras abonar los impuestos trimestrales el Runway permanezca en zona verde (> 3-6 meses).",
        ],
      ],
    },
    {
      sectionTitle: "7. CONSEJOS, TRUCOS Y ATAJOS DE TECLADO",
      sectionIcon: "💡",
      badge: "PRODUCTIVIDAD Y TRUCOS",
      headers: [
        "Atajo / Consejo",
        "¿Cómo se utiliza en Google Sheets?",
        "Ventaja y Prevención de Errores",
      ],
      rows: [
        [
          "⌨️ Ctrl + Shift + V (Cmd + Shift + V en Mac)",
          "Pega siempre como 'Solo valores' los datos extraídos de bancos o de ficheros Excel externos.",
          "Evita sobreescribir las tipografías, colores, bordes y formatos condicionales de la plantilla.",
        ],
        [
          "⌨️ Ctrl + K (Vincular documentos)",
          "Selecciona una celda (como el número de factura o un gasto) y pulsa Ctrl + K para añadir el enlace a su archivo PDF en Google Drive o a la web del proveedor.",
          "Auditoría y control documental instantáneo en 1 clic para ti y tu gestor.",
        ],
        [
          "⌨️ Ctrl + Flecha / Ctrl + Inicio",
          "Ctrl + Flecha Abajo salta al último registro de una tabla sin hacer scroll manual. Ctrl + Inicio vuelve de inmediato a la casilla B2 de la hoja.",
          "Ahorra minutos de navegación en tablas con cientos de facturas o movimientos bancarios.",
        ],
        [
          "💳 Truco: Límite de Póliza en 'Ajustes'",
          "Introduce en la hoja 'Ajustes' el límite contratado en pólizas de crédito o líneas de descuento bancario.",
          "El sistema calculará automáticamente tu 'Liquidez Total' sumando la línea no dispuesta sin falsear tu saldo de tesorería real.",
        ],
        [
          "💾 Copias de Respaldo Históricas",
          "Al finalizar cada ejercicio o trimestre, ve a 'Archivo' > 'Descargar' > 'Microsoft Excel (.xlsx)' o 'Crear una copia'.",
          "Mantén una fotografía fija e inmutable de tus estados financieros cerrados para auditorías o comparativas interanuales.",
        ],
      ],
    },
    {
      sectionTitle: "8. PREGUNTAS FRECUENTES (FAQS) Y RESOLUCIÓN DE DUDAS",
      sectionIcon: "❓",
      badge: "SOPORTE Y FAQS",
      headers: [
        "Pregunta Frecuente",
        "Explicación Detallada",
        "Solución / Canal de Ayuda",
      ],
      rows: [
        [
          "❓ ¿Qué ocurre si renombro una pestaña de la plantilla?",
          "El motor del Dashboard localiza internamente las hojas mediante su identificador numérico inmutable (Sheet ID).",
          "Puedes renombrar pestañas como 'Gastos Fijos' o 'Ajustes' según la denominación de tu empresa sin que las macros ni fórmulas fallen.",
        ],
        [
          "❓ ¿Se borran mis datos manuales al sincronizar con el conector ERP?",
          "En absoluto. Las hojas manuales ('Gastos Fijos', 'Bancos', 'Equipo', 'Ajustes') están totalmente segregadas del proceso de sincronización.",
          "El conector únicamente actualiza las hojas transaccionales importadas ('Ventas', 'Compras', 'Cobros', 'Pagos').",
        ],
        [
          "❓ ¿Cómo incluyo costes no registrados en el ERP (nóminas, autónomos, préstamos)?",
          "Utiliza la hoja 'Equipo' para el coste de empleados (bruto + Seguridad Social a cargo de empresa) y la hoja 'Gastos Fijos' para cuotas de autónomos, préstamos y suministros.",
          "El motor financiero suma ambas fuentes para calcular el gasto total real de tu actividad.",
        ],
        [
          "❓ ¿Qué hago si alguien borra una fórmula o desconfigura una hoja?",
          "Accede al menú superior '📊 Panel financiero' > '⚙️ Superadmin' > '🛠️ Reparar Hojas'.",
          "El asistente restaurará todas las fórmulas nativas, nombres de rango y validaciones de datos sin tocar ninguno de tus registros.",
        ],
        [
          "❓ ¿Cómo comparto el libro con mi equipo o asesor contable?",
          "Usa el botón estándar 'Compartir' de Google Sheets. Asigna rol de 'Lector' o 'Comentarista' si solo deben consultar.",
          "Las opciones críticas de modificación estructural están además protegidas mediante la contraseña de Superadmin creada durante la instalación.",
        ],
        [
          "❓ ¿Dónde solicito soporte técnico o solicito conectores para mi ERP?",
          "SERVEIX ofrece soporte oficial y desarrollo de conectores independientes.",
          "Escríbenos a soporte@serveix.me o visita https://www.serveix.me. ¡Me sirve!",
        ],
      ],
    },
  ]);

  function showInfoModal() {
    const ui = getSafeUi_();
    if (!ui) return;

    const dev = getDeveloperInfo_();

    let licenseBadgeHtml = "";
    if (typeof AdBillboard !== "undefined") {
      const ads = AdBillboard.getAllAds();
      licenseBadgeHtml = ads
        .map((ad) => {
          if (ad.isLicensed()) {
            return `<div class="card license-active bold text-center" style="padding: 10px; font-size:0.82rem;">✅ Conector ${ad.name} activado (Licencia SERVEIX)</div>`;
          }
          return `
          <div class="promo-box" style="border-left-color: ${ad.brandColor || "#FD6C00"};">
            <div class="promo-badge bold">${ad.symbol || "🔌"} MÓDULO ${ad.name.toUpperCase()} · SERVEIX</div>
            <div class="promo-title bold">Conexión en 1 Clic · ${ad.claim}</div>
            <div class="promo-desc">
              ${ad.pitch} Desarrollado por <strong>SERVEIX</strong>. <strong>${ad.priceType} (${ad.price})</strong>.
            </div>
            <div class="flex gap-2 items-center">
              <a href="${ad.buyUrl}" target="_blank" class="btn-promo btn-buy bold flex items-center justify-center">🛒 Comprar Licencia</a>
              <button type="button" class="btn-promo btn-act bold" onclick="handleActivateLicense()">🔑 Activar Clave</button>
            </div>
            <div class="legal-mini">
              ⚖️ <strong>Aviso legal:</strong> ${ad.legalDisclaimer ? ad.legalDisclaimer.summary : "Desarrollo independiente de SERVEIX."}
            </div>
          </div>
        `;
        })
        .join("");
    }

    // HTML y CSS optimizado, ligero y DRY
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <base target="_top">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            /* Utilidades */
            .flex { display: flex; } .flex-col { flex-direction: column; }
            .items-center { align-items: center; } .justify-center { justify-content: center; } .justify-between { justify-content: space-between; }
            .gap-1 { gap: 4px; } .gap-2 { gap: 8px; } .gap-3 { gap: 12px; }
            .text-center { text-align: center; } .bold { font-weight: 700; } .semi { font-weight: 600; }

            /* Base */
            * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', system-ui, sans-serif; }
            body { background: #f8fafc; color: #1e293b; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
            a { color: #007da5; text-decoration: none; cursor: pointer; } a:hover { color: #005d7b; text-decoration: underline; }

            /* UI Elements compartidos */
            .card { background: #fff; border-radius: 10px; border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,.03); }

            /* Cabecera */
            .header-icon { width: 42px; height: 42px; border-radius: 12px; background: #e6f2f6; color: #007da5; font-size: 1.4rem; margin: 0 auto 6px; }

            /* Módulos Promo */
            .promo-box { background: linear-gradient(135deg, #282848, #1a1a32); color: #fff; border-radius: 12px; padding: 14px 16px; border-left: 4px solid; box-shadow: 0 4px 14px -2px rgba(40,40,72,.45); }
            .promo-badge { font-size: .68rem; color: #FDA061; text-transform: uppercase; margin-bottom: 4px; }
            .promo-title { font-size: .95rem; margin-bottom: 4px; }
            .promo-desc { font-size: .78rem; color: #FED0B0; line-height: 1.35; margin-bottom: 10px; }
            .btn-promo { font-size: .78rem; padding: 7px 12px; border-radius: 6px; cursor: pointer; transition: .2s; border: none; }
            .btn-buy { background: #FD6C00; color: #fff; } .btn-buy:hover { background: #FD893A; }
            .btn-act { background: rgba(255,255,255,.12); color: #fff; border: 1px solid rgba(255,255,255,.25); } .btn-act:hover { background: rgba(255,255,255,.22); }
            .legal-mini { font-size: .68rem; color: #cbd5e1; margin-top: 10px; opacity: .9; }
            .license-active { background: #f0fdf4; color: #166534; border-color: #bbf7d0; }

            /* Botones Menú */
            .btn-card { width: 100%; padding: 12px 14px; cursor: pointer; transition: .2s; text-align: left; color: inherit; }
            .btn-card:hover { transform: translateY(-2px); box-shadow: 0 5px 10px -2px rgba(0,0,0,.06); }
            .btn-primary { border-color: #007da5; background: linear-gradient(135deg, #007da5, #005d7b); color: #fff; }
            .btn-primary:hover { box-shadow: 0 6px 12px -2px rgba(0,125,165,.35); }
            .card-icon { font-size: 1.4rem; flex-shrink: 0; width: 32px; }

            /* Tarjeta de Desarrollador (Toggle) */
            .toggle-card { display: none; padding: 12px 14px; animation: fadeIn .2s; font-size: .8rem; max-height: 250px; overflow-y: auto; }
            @keyframes fadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
            .dev-row { padding: 4px 0; border-bottom: 1px solid #f1f5f9; } .dev-row:last-child { border: none; }
            .dev-label { color: #475569; font-weight: 600; } .dev-val { color: #0f172a; text-align: right; }
            .dev-desc { margin-top: 8px; font-size: .75rem; color: #64748b; background: #f8fafc; padding: 8px 10px; border-radius: 6px; }

            /* Caja Legal */
            .legal-box { font-size: .72rem; color: #475569; background: #f1f5f9; padding: 15px; border-radius: 8px; margin-top: 10px; line-height: 1.5; border-left: 3px solid #007da5; }
            .legal-box ul { padding-left: 20px; margin: 8px 0; } .legal-box p { margin-bottom: 6px; } .legal-box p:last-child { margin-bottom: 0; }

            /* Status y Footer */
            .status-box { min-height: 20px; font-size: .8rem; font-weight: 500; }
            .status-loading { color: #2563eb; } .status-success { color: #16a34a; } .status-error { color: #dc2626; }
            .footer-txt { font-size: .75rem; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="text-center">
            <div class="header-icon flex items-center justify-center">ℹ️</div>
            <h2 class="bold" style="font-size:1.2rem;">Información y soporte</h2>
          </div>


          ${licenseBadgeHtml}

          <div class="flex flex-col gap-2">
            <button class="card btn-card btn-primary flex items-center gap-2" onclick="handleOpenInstructions(false)">
              <div class="card-icon flex justify-center">📖</div>
              <div class="flex flex-col gap-1">
                <span class="bold" style="font-size:.9rem;">Abrir manual</span>
                <span style="font-size:.75rem; opacity:.88;">Instalación, métricas, fiscalidad, workflows y FAQs</span>
              </div>
            </button>

            <button class="card btn-card flex items-center gap-2" onclick="handleToggleCard('devDetailsCard')">
              <div class="card-icon flex justify-center">👨‍💻</div>
              <div class="flex flex-col gap-1">
                <span class="bold" style="font-size:.9rem;">Desarrollador y contacto</span>
                <span style="font-size:.75rem; opacity:.88;">${dev.name} · ${dev.brand}</span>
              </div>
            </button>
          </div>

          <div id="devDetailsCard" class="card toggle-card">
            <div class="flex justify-between dev-row"><span class="dev-label">Desarrollador</span><span class="dev-val">${dev.name}</span></div>
            <div class="flex justify-between dev-row"><span class="dev-label">Especialidad</span><span class="dev-val semi" style="color:#007da5;">Empresario, emprendedor... no solo un culo inquieto!</span></div>
            <div class="flex justify-between dev-row"><span class="dev-label">Marca</span><span class="dev-val">${dev.brand}</span></div>
            <div class="flex justify-between dev-row"><span class="dev-label">Web</span><span class="dev-val"><a href="${dev.website}" target="_blank">www.serveix.me</a></span></div>
            <div class="flex justify-between dev-row"><span class="dev-label">Email</span><span class="dev-val"><a href="mailto:${dev.email}">${dev.email}</a></span></div>
            <div class="flex justify-between dev-row"><span class="dev-label">Versión</span><span class="dev-val">${dev.version}</span></div>
            <div class="dev-desc">${dev.description}</div>
          </div>
          <div class="legal-box">
            <p><strong>Aviso legal y exención de responsabilidad:</strong> Esta plantilla y conectores son de desarrollo independiente por <strong>SERVEIX</strong>. No son un producto oficial de ningún proveedor ERP, quedando estos totalmente eximidos de responsabilidad técnica o sobre los datos.</p>
            <p>Al utilizar esta herramienta, el usuario acepta expresamente:</p>
            <ul>
              <li><strong>Modificaciones irreversibles y Backups:</strong> La conexión API puede alterar información de su sistema. Es imprescindible realizar copias de seguridad previas y validar su uso en un entorno de pruebas.</li>
              <li><strong>Producto MVP y Exoneración:</strong> Se proporciona "tal cual". Su uso es bajo la <strong>exclusiva responsabilidad del usuario</strong>. SERVEIX no responderá por pérdidas de datos, daños indirectos ni lucro cesante derivados de posibles <em>bugs</em>.</li>
            </ul>
          </div>
        </div>
        <div id="statusBox" class="status-box text-center"></div>
          <div class="text-center footer-txt">
            <a class="semi" onclick="handleOpenInstructions(true)">Regenerar el manual completo</a>
          </div>

          <script>
            function setStatus(text, type) {
              const box = document.getElementById('statusBox');
              box.className = 'status-box text-center ' + (type ? 'status-' + type : '');
              box.innerText = text;
            }
            function handleOpenInstructions(forceRebuild) {
              setStatus(forceRebuild ? 'Regenerando manual...' : 'Cargando manual...', 'loading');
              google.script.run
                .withSuccessHandler(() => {
                  setStatus('¡Listo! Redirigiendo...', 'success');
                  setTimeout(() => google.script.host.close(), 600);
                })
                .withFailureHandler(err => setStatus('Error: ' + (err.message || err), 'error'))
                .uiOpenInstructionsSheet(forceRebuild);
            }
            function handleActivateLicense() {
              google.script.host.close();
              google.script.run.uiActivateLicense();
            }
            function handleToggleCard(cardId) {
              const el = document.getElementById(cardId);
              if (el) el.style.display = (el.style.display === 'block') ? 'none' : 'block';
            }
          </script>
        </body>
      </html>
    `;

    const htmlOutput = HtmlService.createHtmlOutput(htmlContent)
      .setWidth(500)
      .setHeight(560)
      .setTitle("Información y soporte · SERVEIX");

    ui.showModalDialog(htmlOutput, " ");
  }

  // ============================================================================
  // LÓGICA DE ESCRITURA EN SHEET (Se mantiene intacta)
  // ============================================================================

  function buildInstructionsContent_(sheet) {
    sheet.clear();
    sheet.setHiddenGridlines(false);
    sheet.setColumnWidth(1, 24);
    sheet.setColumnWidth(2, 260);
    sheet.setColumnWidth(3, 500);
    sheet.setColumnWidth(4, 420);

    const headerRange = sheet.getRange("B2:D2");
    headerRange.merge();
    headerRange.setValue(
      "📖 MANUAL OPERATIVO Y GUÍA DE INTERPRETACIÓN DEL DASHBOARD",
    );
    headerRange.setBackground(Styles.headers.default.background);
    headerRange.setFontColor(Styles.headers.default.foreground);
    headerRange.setFontWeight(Styles.headers.default.weight);
    headerRange.setFontSize(Styles.fonts.sizes.title);
    headerRange.setHorizontalAlignment("center");
    headerRange.setVerticalAlignment("middle");
    sheet.setRowHeight(2, 48);
    sheet.setRowHeight(3, 14);

    let currentRow = 4;

    INSTRUCTIONS_MANUAL.forEach((section) => {
      const sectionTitleRange = sheet.getRange(currentRow, 2, 1, 3);
      sectionTitleRange.merge();
      sectionTitleRange.setValue(
        `${section.sectionIcon}  ${section.sectionTitle}`,
      );
      sectionTitleRange.setBackground(Styles.theme.primaryDark);
      sectionTitleRange.setFontColor("#ffffff");
      sectionTitleRange.setFontWeight("bold");
      sectionTitleRange.setFontSize(Styles.fonts.sizes.section);
      sectionTitleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(currentRow, 32);
      currentRow++;

      const tableHeaderRange = sheet.getRange(currentRow, 2, 1, 3);
      tableHeaderRange.setValues([section.headers]);
      tableHeaderRange.setBackground(Styles.palette.neutral.border);
      tableHeaderRange.setFontColor(Styles.palette.neutral.darkText);
      tableHeaderRange.setFontWeight("bold");
      tableHeaderRange.setFontSize(Styles.fonts.sizes.small);
      tableHeaderRange.setVerticalAlignment("middle");
      sheet.setRowHeight(currentRow, 26);
      currentRow++;

      const rowCount = section.rows.length;
      const contentRange = sheet.getRange(currentRow, 2, rowCount, 3);
      contentRange.setValues(section.rows);
      contentRange.setWrap(true);
      contentRange.setVerticalAlignment("top");
      contentRange.setFontSize(Styles.fonts.sizes.small);

      sheet
        .getRange(currentRow, 2, rowCount, 1)
        .setFontWeight("bold")
        .setFontColor(Styles.palette.neutral.darkText);
      sheet
        .getRange(currentRow, 3, rowCount, 2)
        .setFontColor(Styles.palette.neutral.darkText);

      for (let i = 0; i < rowCount; i++) {
        const rowNum = currentRow + i;
        const bg =
          i % 2 === 0
            ? Styles.palette.neutral.surface
            : Styles.palette.neutral.surfaceAlt;
        sheet.getRange(rowNum, 2, 1, 3).setBackground(bg);

        const rowData = section.rows[i];
        const maxLen = Math.max(
          (rowData[0] || "").length,
          (rowData[1] || "").length,
          (rowData[2] || "").length,
        );
        const dynamicHeight = Math.max(
          56,
          Math.min(130, Math.ceil(maxLen / 48) * 18),
        );
        sheet.setRowHeight(rowNum, dynamicHeight);
      }

      contentRange.setBorder(
        true,
        true,
        true,
        true,
        false,
        false,
        Styles.palette.neutral.divider,
        SpreadsheetApp.BorderStyle.SOLID,
      );
      sheet.setRowHeight(currentRow + rowCount, 14);
      currentRow += rowCount + 1;
    });

    const footerRange = sheet.getRange(currentRow, 2, 1, 3);
    footerRange.merge();
    footerRange.setValue(
      "SERVEIX · Soluciones que sirven, automatización e integración para Google · Soporte oficial: info@serveix.me · Web: https://www.serveix.me",
    );
    footerRange.setBackground(Styles.palette.neutral.surfaceAlt);
    footerRange.setFontColor(Styles.palette.neutral.mutedText);
    footerRange.setFontSize(Styles.fonts.sizes.micro || 8);
    footerRange.setHorizontalAlignment("center");
    footerRange.setVerticalAlignment("middle");
    sheet.setRowHeight(currentRow, 30);

    try {
      sheet.setTabColor(Styles.tabColors.dashboard);
    } catch (e) {}
  }

  function openOrCreateInstructionsSheet(forceRebuild) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet =
      ss.getSheetByName("Instrucciones") ||
      ss.getSheetByName("Instruccuiones") ||
      ss.getSheetByName("Manual");

    if (!sheet) {
      const allSheets = ss.getSheets();
      for (let i = 0; i < allSheets.length; i++) {
        try {
          const val = allSheets[i].getRange("B2").getValue();
          if (
            typeof val === "string" &&
            val.indexOf("MANUAL OPERATIVO") !== -1
          ) {
            sheet = allSheets[i];
            break;
          }
        } catch (e) {}
      }
    }

    const isOutdatedVersion = sheet && sheet.getLastRow() < 70;

    if (!sheet) {
      sheet = ss.insertSheet("Instrucciones");
      buildInstructionsContent_(sheet);
    } else if (forceRebuild === true || isOutdatedVersion) {
      buildInstructionsContent_(sheet);
    }

    ss.setActiveSheet(sheet);
    try {
      ss.toast(
        "Manual de Instrucciones listo (8 secciones)",
        "ℹ️ Información",
        4,
      );
    } catch (e) {}
    return true;
  }

  function showDeveloperInfo() {
    const ui = getSafeUi_();
    if (!ui) return;

    const dev = getDeveloperInfo_();
    let moduleText = "";
    if (typeof AdBillboard !== "undefined") {
      moduleText = AdBillboard.getAllAds()
        .map(
          (ad) =>
            "🔌 Conector " +
            ad.name +
            " (" +
            (ad.partnerBadge || "SERVEIX") +
            "):\n" +
            "• Software: " +
            ad.name +
            " - «" +
            ad.claim +
            "»\n" +
            "• Valoración: " +
            ad.rating +
            "\n" +
            "• Licencia conector: " +
            ad.price +
            " (" +
            ad.priceType +
            ")\n" +
            "• Estado: " +
            (ad.isLicensed()
              ? "✅ Activado"
              : "🔒 No activado (Versión Base)") +
            "\n",
        )
        .join("\n");
    }

    const mensaje =
      "👨‍💻 INFORMACIÓN DEL SISTEMA Y CONECTORES\n" +
      "--------------------------------------------------\n" +
      "• Desarrollador: " +
      dev.name +
      "\n" +
      "• Marca: " +
      dev.brand +
      "\n" +
      "• Sitio Web: " +
      dev.website +
      "\n" +
      "• Contacto: " +
      dev.email +
      "\n" +
      "• Versión: " +
      dev.version +
      "\n\n" +
      (moduleText ? moduleText + "\n" : "") +
      "⚖️ Aviso legal y responsabilidad:\n" +
      "Esta plantilla es un desarrollo independiente de SERVEIX. No es un producto oficial de ninguna plataforma ERP. Soporte y mantenimiento exclusivo por SERVEIX.\n\n" +
      "Descripción:\n" +
      dev.description;

    ui.alert("Información y soporte · SERVEIX", mensaje, ui.ButtonSet.OK);
  }

  return Object.freeze({
    showInfoModal,
    openOrCreateInstructionsSheet,
    showDeveloperInfo,
    rebuildInstructionsSheet: () => openOrCreateInstructionsSheet(true),
  });
})();

// ============================================================================
// PUENTES GLOBALES (Requeridos por Google Apps Script)
// ============================================================================
function uiShowInfoModal() {
  return InfoActions.showInfoModal();
}
function mostrarModalInformacion() {
  return InfoActions.showInfoModal();
}
function uiOpenInstructionsSheet(forceRebuild) {
  return InfoActions.openOrCreateInstructionsSheet(forceRebuild);
}
function abrirInstrucciones() {
  return InfoActions.openOrCreateInstructionsSheet(false);
}
function abrirOcrearHojaInstrucciones() {
  return InfoActions.openOrCreateInstructionsSheet(false);
}
function regenerarInstrucciones() {
  return InfoActions.openOrCreateInstructionsSheet(true);
}
function uiShowDeveloperInfo() {
  return InfoActions.showDeveloperInfo();
}
function mostrarInfoDesarrollador() {
  return InfoActions.showDeveloperInfo();
}

if (typeof globalThis !== "undefined") {
  globalThis.InfoActions = InfoActions;
  globalThis.uiShowInfoModal = uiShowInfoModal;
  globalThis.mostrarModalInformacion = mostrarModalInformacion;
  globalThis.uiOpenInstructionsSheet = uiOpenInstructionsSheet;
  globalThis.abrirInstrucciones = abrirInstrucciones;
  globalThis.abrirOcrearHojaInstrucciones = abrirOcrearHojaInstrucciones;
  globalThis.regenerarInstrucciones = regenerarInstrucciones;
  globalThis.uiShowDeveloperInfo = uiShowDeveloperInfo;
  globalThis.mostrarInfoDesarrollador = mostrarInfoDesarrollador;
}
