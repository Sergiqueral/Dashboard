/**
 * ============================================================================
 * 62_InfoActions.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Gestión del diálogo interactivo de Información, generación
 * y actualización completa de la hoja de Instrucciones (manual operativo,
 * licenciamiento de conectores comerciales, botones y métricas),
 * y visualización de la información del desarrollador.
 * Patrón: Namespace (IIFE) + Puentes Globales para Google Apps Script.
 * ============================================================================
 */

const InfoActions = (function () {

  /** Obtiene la interfaz de forma segura en entornos interactivos. */
  function getSafeUi_() {
    try {
      return SpreadsheetApp.getUi();
    } catch (e) {
      return null;
    }
  }

  /**
   * Obtiene los datos oficiales del desarrollador y del estado de licencia de SERVEIX.
   */
  function getDeveloperInfo_() {
    const fallback = {
      name: "Sergio Queral Tolos",
      brand: "SERVEIX / Gorila",
      email: "info@serveix.me",
      website: "https://www.serveix.me",
      version: typeof CONFIG !== "undefined" && CONFIG.version ? CONFIG.version : "2.1.0",
      description: "Soluciones que sirven, automatización e integración para Google."
    };

    let info = Object.assign({}, fallback);
    if (typeof CONFIG !== "undefined" && CONFIG.developer) {
      info = Object.assign(info, CONFIG.developer);
    }

    // Metadatos agnósticos del proveedor o conector activo
    const activeProv = typeof ProviderGateway !== "undefined" && typeof ProviderGateway.getActiveProvider === "function"
      ? ProviderGateway.getActiveProvider()
      : null;

    const partner = (typeof CONFIG !== "undefined" && CONFIG.partner) ? CONFIG.partner : (activeProv ? activeProv.partner : null);
    const commInfo = activeProv ? (activeProv.commercial || null) : null;

    const isUnlocked = activeProv && typeof ProviderGateway !== "undefined" && ProviderGateway.isProviderUnlocked
      ? ProviderGateway.isProviderUnlocked(activeProv.id)
      : true;

    info.hasActiveProvider = Boolean(activeProv);
    info.activeProvider = activeProv;
    info.partner = partner;
    info.isUnlocked = isUnlocked;
    info.checkoutUrl = (commInfo && commInfo.checkoutUrl) || "https://www.serveix.me";
    info.providerPrice = (commInfo && commInfo.price) || "10 €";
    info.licenseType = (commInfo && commInfo.licenseType) || "Licencia comercial con actualizaciones";
    info.partnerBadge = (commInfo && commInfo.partnerBadge) || (partner ? partner.badge : "");
    info.systemApproval = (commInfo && commInfo.systemApproval) || "Desarrollo independiente de SERVEIX · Soporte directo";
    info.legalNotice = (commInfo && commInfo.legalNotice) || (partner ? partner.legalNotice : "Aviso legal: Esta plantilla de Google Sheets ha sido desarrollada de forma independiente por SERVEIX.");

    return info;
  }

  /**
   * Catálogo estructurado con todo el contenido del manual operativo para la hoja "Instrucciones".
   */
  const INSTRUCTIONS_MANUAL = Object.freeze([
    {
      sectionTitle: "1. INSTALACIÓN Y SEGURIDAD DEL SISTEMA",
      sectionIcon: "🚀",
      badge: "PUESTA EN MARCHA",
      headers: ["Componente / Concepto", "¿Qué hace y cómo funciona?", "Buenas Prácticas y Consejos"],
      rows: [
        [
          "🚀 Instalación del Dashboard",
          "Se ejecuta desde el menú '📊 Panel financiero' > '🚀 Instalar dashboard'. Crea y configura automáticamente todas las hojas necesarias (Ajustes, Dashboard, Cálculos, etc.) sin interferir con otras hojas del documento.",
          "Solo se ejecuta la primera vez. Si el sistema ya está instalado, te ofrecerá reparar o reconfigurar de manera segura sin sobreescribir datos."
        ],
        [
          "🔒 Contraseña Maestra (Superadmin)",
          "Durante la instalación se solicita crear una contraseña de administrador. Protege las acciones críticas del submenú 'Superadmin' (Desinstalar, Limpiar datos, Restablecer formato).",
          "No se guarda en ninguna celda visible: reside en las propiedades protegidas del script ('SystemProperties'). Evita que usuarios no autorizados borren datos por error."
        ],
        [
          "🛡️ Protección de Hojas y Fórmulas",
          "Las hojas de base de datos importadas ('Ventas', 'Compras', etc.) y la hoja de 'Cálculos' quedan protegidas para asegurar la integridad de las fórmulas matriciales.",
          "Nunca desprotejas manualmente las hojas del sistema; si necesitas añadir datos adicionales, utiliza las hojas editables ('Gastos Fijos', 'Bancos', 'Ajustes')."
        ]
      ]
    },
    {
      sectionTitle: "2. CONEXIÓN CON TU ERP (CATÁLOGO DE CONECTORES Y EXTENSIONES)",
      sectionIcon: "🔌",
      badge: "PLANES Y CONECTIVIDAD",
      headers: ["Modelo / Módulo", "Características y Alcance", "Precios y Activación"],
      rows: [
        [
          "🌱 Versión Base (Modo Limpio o Demo)",
          "100% Funcional sin coste. Permite usar el Dashboard introduciendo manualmente los registros en las hojas operativas ('Gastos Fijos', 'Bancos', etc.) o cargando datos de prueba simulados (Mock ERP).",
          "Gratis para siempre. Incluye todo el motor financiero, matriz de cashflow, métricas de solvencia, Runway y semáforos."
        ],
        [
          "🔌 Módulos y Conectores ERP (SERVEIX)",
          "Conexión directa mediante API para sincronizar facturas emitidas, compras, abonos, cobros, pagos y vencimientos en tiempo real mediante módulos conectores desarrollados por SERVEIX.",
          "10 € (Licencia comercial de SERVEIX · Pago único de por vida con actualizaciones). Conectores desarrollados de forma independiente por SERVEIX."
        ],
        [
          "🛒 Compra y Activación de Licencias",
          "Adquiere las licencias de conectores en https://www.serveix.me. Tras el pago recibirás tu clave para activarla en el menú '🚀 Conectores ERP y Ofertas' o en el panel de Información.",
          "Desarrollado por Sergio Queral Tolos (SERVEIX). Web: www.serveix.me | Contacto: soporte@serveix.me."
        ],
        [
          "⚖️ Independencia y aviso legal",
          "Esta plantilla y sus conectores son creaciones propias e independientes de SERVEIX. Los proveedores de ERPs o software de gestión no son responsables del desarrollo, datos ni soporte técnico de esta plantilla.",
          "Cualquier consulta, incidencia o soporte técnico es gestionado exclusivamente por SERVEIX a través de soporte@serveix.me."
        ],
        [
          "📦 Migración entre versiones (1 Clic)",
          "Si en el futuro descargas una nueva versión o plantilla (/copy) del Dashboard, puedes importar todos tus datos manuales desde 'Superadmin' > 'Migrar datos desde otro Dashboard'.",
          "Solo pegas el enlace de tu hoja anterior y el sistema transfiere Gastos Fijos, Bancos, Equipo y Ajustes en 3 segundos sin copiar a mano."
        ],
        [
          "🔁 Sincronización continua",
          "Con un conector ERP activado, ejecuta 'Sincronizar datos' en el menú superior para actualizar las bases de datos contables en cuestión de segundos.",
          "Recomendado ejecutar al iniciar la jornada o tras contabilizar facturas y cobros en tu programa de facturación."
        ]
      ]
    },
    {
      sectionTitle: "3. GUÍA DE BOTONES Y MENÚ '📊 PANEL FINANCIERO'",
      sectionIcon: "🖱️",
      badge: "OPERATIVA DIARIA",
      headers: ["Botón / Opción del Menú", "¿Para qué sirve exactamente?", "Resultado esperado en el libro"],
      rows: [
        [
          "📈 Actualizar Dashboard",
          "Fuerza el recálculo completo de todas las métricas del motor ('07_Engine.js') y refresca visualmente las tarjetas, semáforos y listas del Dashboard.",
          "Úsalo tras añadir gastos fijos, nóminas en 'Equipo' o saldos en 'Bancos' para que los KPIs reflejen los cambios al instante."
        ],
        [
          "🗂️ Clasificar Tipo de Flujo",
          "Analiza automáticamente los conceptos de las hojas 'Gastos Fijos' e 'Ingresos Recurrentes' y asigna si corresponden a flujo Operativo, de Inversión o de Financiación.",
          "Asegura que el cálculo de la 'Matriz_Cashflow' y el EBITDA no se distorsionen con gastos financieros o de capital."
        ],
        [
          "🔑 Conectar ERP / Activar Licencia",
          "Permite introducir la clave de licencia adquirida por 10 € en www.serveix.me para activar la conexión API con tu software ERP.",
          "Una vez activada, la opción actualiza el menú y habilita la sincronización automática de por vida."
        ],
        [
          "🔀 Cambiar / Conectar Proveedor",
          "Permite modificar la API Key de tu ERP o alternar entre el entorno de pruebas (Mock) y tu cuenta real conectada.",
          "Valida las credenciales antes de guardar y te pregunta si deseas sincronizar de inmediato."
        ],
        [
          "🛠️ Reparar Hojas (Superadmin)",
          "Restaura fórmulas borradas, cabeceras alteradas y rangos con nombre del sistema que hayan podido sufrir manipulaciones accidentales.",
          "NO borra tus datos: respeta completamente tus registros manuales y vuelve a dejar las fórmulas operativas."
        ],
        [
          "🖌️ Restablecer Formato (Superadmin)",
          "Vuelve a aplicar los colores corporativos, bordes, tamaños de fuente y alineaciones originales según la guía de estilo ('02_Styles.js').",
          "Muy útil si alguien ha pegado celdas con formatos externos de Excel o estilos rotos."
        ],
        [
          "📦 Migrar datos desde otro Dashboard (Superadmin)",
          "Transfiere automáticamente las tablas manuales y configuraciones de una versión o copia anterior del Dashboard.",
          "Asistente en 1 clic: solo introduce el enlace de la hoja previa y los datos se vuelcan sin tocar fórmulas."
        ],
        [
          "🧹 Limpiar Datos (Superadmin)",
          "Elimina permanentemente los registros de las hojas de datos importados ('Ventas', 'Compras', etc.) respetando la estructura y tus hojas manuales.",
          "Requiere confirmación escrita explícita para evitar pérdidas involuntarias."
        ],
        [
          "🗑️ Desinstalar dashboard (Superadmin)",
          "Elimina las hojas del sistema, desprotege el archivo y resetea las propiedades internas, dejando el libro en su estado previo.",
          "Acción de máxima seguridad: requiere contraseña de administrador y confirmación de seguridad."
        ],
        [
          "ℹ️ Información y ayuda",
          "Abre el diálogo modal con acceso rápido a esta guía de instrucciones, opciones de activación y contacto de SERVEIX.",
          "Puedes llamarlo tanto desde el menú superior como desde el botón gráfico de la hoja."
        ]
      ]
    },
    {
      sectionTitle: "4. INTERPRETACIÓN DE MÉTRICAS DEL DASHBOARD",
      sectionIcon: "📊",
      badge: "ANÁLISIS FINANCIERO",
      headers: ["Indicador / Métrica", "¿Cómo se calcula y qué significa?", "Cómo interpretarlo y Semáforos"],
      rows: [
        [
          "💵 Saldo Real Tesorería",
          "Suma de todos los saldos registrados en las cuentas de la hoja 'Bancos' más los cobros y pagos bancarios consolidados.",
          "Es la liquidez en cuenta ahora mismo. Debe coincidir con la posición real de tus extractos bancarios."
        ],
        [
          "⚖️ Posición Neta",
          "Calcula: [Cobros Pendientes de Clientes] - [Pagos Pendientes a Proveedores].",
          "🟢 Positiva: Te deben más de lo que debes a proveedores.\n🔴 Negativa: Tienes más obligaciones a pagar que derechos de cobro."
        ],
        [
          "🔮 Saldo Tras Pendientes",
          "Simulación: [Saldo Real Tesorería] + [Posición Neta]. Responde a: ¿cuánto dinero quedaría si hoy se cobrase todo y se pagase todo?",
          "Si este valor es negativo, la empresa tiene un déficit estructural de caja a corto plazo que requerirá financiación."
        ],
        [
          "🛡️ Caja Disponible",
          "Tesorería Real restando la reserva estimada para impuestos del trimestre (IVA devengado - deducible, IRPF Mod. 111 y provisión Sociedades).",
          "🟢 Por encima del mínimo: Caja libre para operar.\n🔴 En peligro: Gastarías dinero que pertenece a la Agencia Tributaria."
        ],
        [
          "🌊 Liquidez Total",
          "Suma: [Caja Disponible] + [Crédito no dispuesto en pólizas bancarias indicado en Ajustes].",
          "Representa el poder de compra y reacción financiera inmediata ante imprevistos u oportunidades de negocio."
        ],
        [
          "⏳ Runway (Meses de Colchón)",
          "Meses que la caja disponible puede mantener viva la empresa a ritmo de consumo mensual (gastos fijos + nóminas + compras medias).",
          "🟢 > 3-6 meses: Zona de tranquilidad operativa.\n🟡 1-3 meses: Precaución.\n🔴 < 1 mes: Riesgo crítico de insolvencia."
        ],
        [
          "🧱 Cobertura de Deudas",
          "Ratio: ([Tesorería Real] + [Cobros Pendientes]) / [Pagos Pendientes].",
          "🟢 >= 1.0 (100%): Todas las deudas registradas están cubiertas.\n🔴 < 0.75: No hay suficiente caja esperada para cumplir compromisos."
        ],
        [
          "📈 Ventas Netas",
          "Facturación neta acumulada en el ejercicio: [Total Ventas] - [Total Abonos / Devoluciones].",
          "Mide el volumen de negocio real y sirve de denominador para los ratios de rentabilidad operativa."
        ],
        [
          "💎 Resultado Operativo (EBITDA)",
          "Margen económico de la actividad antes de gastos financieros, amortizaciones e impuestos.",
          "🟢 Positivo: Tu modelo operativo genera beneficio.\n🔴 Negativo: La empresa pierde dinero operando, con independencia de la financiación."
        ],
        [
          "🎯 Margen Operativo (%)",
          "Porcentaje: [Resultado Operativo] / [Ventas Netas].",
          "Compara directamente contra el 'Objetivo de Margen' definido en la hoja 'Ajustes'. 🟢 Verde si lo supera, 🔴 Rojo si queda por debajo."
        ],
        [
          "💧 Flujo de Caja del Mes",
          "Cobros reales ingresados en banco en el mes en curso menos pagos reales salidos en el mes (Criterio de caja puro).",
          "A diferencia del beneficio contable, refleja si este mes la cuenta corriente ha engordado o ha adelgazado."
        ],
        [
          "🏛️ Impuestos Pendientes",
          "Bolsa estimada para liquidaciones tributarias: IVA neto acumulado + Retenciones IRPF nóminas/alquileres + Provisión de Sociedades.",
          "No es dinero del negocio: mantén siempre esta cantidad separada o reservada en tu previsión de tesorería."
        ],
        [
          "📥 Pendiente de Cobro",
          "Total de facturas emitidas a clientes que aún no han sido cobradas (vencidas o vigentes).",
          "Mide el capital circulante en manos de terceros. Un volumen desmedido exige revisar políticas de cobro."
        ],
        [
          "⚠️ Morosidad de Clientes",
          "Importe total de facturas emitidas cuya fecha de vencimiento ya ha expirado y siguen sin cobrar.",
          "🟢 0 €: Cartera al día.\n🔴 > 0 €: Deuda vencida. Requiere acción inmediata de reclamación."
        ],
        [
          "🚨 Ratio de Morosidad (%)",
          "Porcentaje: [Morosidad de Clientes] / [Pendiente de Cobro Total].",
          "🟢 < 5%: Nivel excelente de cobro.\n🟡 5% - 15%: Nivel de alerta.\n🔴 > 15%: Riesgo grave de fallidos e impagados."
        ],
        [
          "📤 Pendiente de Pago",
          "Obligaciones totales contraídas con proveedores y acreedores pendientes de liquidar.",
          "Controla que las fechas de vencimiento de tus pagos estén alineadas con el calendario de cobros de clientes."
        ]
      ]
    },
    {
      sectionTitle: "5. GUÍA FISCAL Y TRIBUTARIA (GESTIÓN DE RESERVAS)",
      sectionIcon: "🏛️",
      badge: "IMPUESTOS Y OBLIGACIONES",
      headers: ["Impuesto / Modelo", "¿Cómo opera y cuándo se liquida?", "Regla de Oro y Buenas Prácticas"],
      rows: [
        [
          "🏛️ Provisión Trimestral de Impuestos",
          "El dinero recaudado por IVA o retenido por IRPF no es beneficio de la empresa, sino fondos en depósito de la Agencia Tributaria.",
          "El Dashboard descuenta automáticamente este importe en la tarjeta 'Caja Disponible' para asegurar que jamás gastes el dinero de tus tributos."
        ],
        [
          "🧾 IVA Trimestral (Modelo 303)",
          "Diferencia entre el IVA devengado (repercutido a clientes en facturas de venta) y el IVA soportado (pagado a proveedores deducible).",
          "Vencimientos: 20 de abril (1T), 20 de julio (2T), 20 de octubre (3T) y 30 de enero (4T). Si facturas a crédito, recuerda que el devengo tributario suele generarse antes del cobro bancario real."
        ],
        [
          "👥 Retenciones IRPF (Modelos 111 y 115)",
          "Modelo 111: Retenciones a cuenta aplicadas a nóminas de empleados y facturas de profesionales autónomos.\nModelo 115: Retenciones por alquiler de inmuebles de la actividad.",
          "Se liquidan trimestralmente (mismo calendario que el 303). Estas retenciones reducen tu liquidez disponible exactamente en la misma fecha de pago que el IVA."
        ],
        [
          "🏢 Impuesto sobre Sociedades (Modelos 200 y 202)",
          "Modelo 200: Declaración anual del gravamen del beneficio (23%-25% sobre base imponible positiva) que se presenta entre el 1 y el 25 de julio.\nModelo 202: Pagos fraccionados a cuenta en abril, octubre y diciembre.",
          "Reserva mensualmente en una subcuenta bancaria o provisiona en 'Ajustes' el 20-25% del EBITDA positivo para amortiguar el impacto del pago corporativo anual."
        ],
        [
          "📅 Calendario Tributario Crítico",
          "Los días 20 de enero, abril, julio y octubre (y el 30 de enero para el 4T) son las fechas en las que el banco adeudará los cargos de Hacienda.",
          "Comprueba 10 días antes del vencimiento la tarjeta 'Impuestos Pendientes' del Dashboard para cotejarla con el borrador de tu asesoría contable."
        ],
        [
          "🛡️ Criterio de Caja vs Devengo",
          "Salvo que estés expresamente acogido al Régimen Especial de Criterio de Caja (RECC), el IVA y el IRPF se adeudan por la fecha de emisión de la factura, no por la fecha de cobro bancario.",
          "Una morosidad elevada de clientes te obligará a adelantar el IVA a Hacienda antes de haber cobrado la factura. Vigila el semáforo de morosidad."
        ]
      ]
    },
    {
      sectionTitle: "6. PROCESOS Y RUTINAS DE TRABAJO RECOMENDADAS (WORKFLOWS)",
      sectionIcon: "🔄",
      badge: "RUTINAS DE GESTIÓN",
      headers: ["Frecuencia / Rutina", "Paso a Paso Operativo", "Objetivo y Decisión Financiera"],
      rows: [
        [
          "☀️ Rutina Diaria (5 Minutos)",
          "1. Abre el Dashboard y pulsa 'Sincronizar datos ERP' (si tienes conector) o revisa tus saldos.\n2. Comprueba los semáforos de 'Caja Disponible' y 'Posición Neta'.\n3. Verifica si hay alertas de morosidad en rojo.",
          "Detectar a primera hora si se requiere reclamar cobros o si el saldo bancario real cubre los pagos programados para el día."
        ],
        [
          "🗓️ Rutina Semanal (15 Minutos)",
          "1. Actualiza en la hoja 'Bancos' los saldos consolidados de tus cuentas.\n2. Revisa las facturas en 'Ventas' vencidas hace más de 15 días y activa reclamación.\n3. Planifica los pagos a proveedores de la siguiente semana según el saldo tras pendientes.",
          "Evitar tensiones de liquidez a 7-15 días vista y mantener la morosidad por debajo del umbral del 5%."
        ],
        [
          "🌙 Cierre Mensual (30 Minutos)",
          "1. Registra en la hoja 'Equipo' los costes de nóminas y Seguridad Social del mes.\n2. Revisa la hoja 'Gastos Fijos' para confirmar si hay nuevas suscripciones o bajas.\n3. Pulsa '🗂️ Clasificar Tipo de Flujo' en el menú.\n4. Analiza la métrica 'Runway' y la 'Matriz_Cashflow'.",
          "Conocer el EBITDA real del mes, confirmar si la empresa ha generado o quemado caja operativa y anticipar necesidades de póliza o crédito."
        ],
        [
          "📋 Cierre Trimestral Fiscal (1 Hora)",
          "1. Ejecuta una sincronización completa del trimestre.\n2. Compara el importe de la tarjeta 'Impuestos Pendientes' con el borrador de liquidación de tu gestor (Modelos 303 y 111).\n3. Tras el cargo bancario de Hacienda del día 20, verifica el nuevo saldo de caja libre.",
          "Cero sobresaltos con Hacienda. Asegurar que tras abonar los impuestos trimestrales el Runway permanezca en zona verde (> 3-6 meses)."
        ]
      ]
    },
    {
      sectionTitle: "7. CONSEJOS, TRUCOS Y ATAJOS DE TECLADO",
      sectionIcon: "💡",
      badge: "PRODUCTIVIDAD Y TRUCOS",
      headers: ["Atajo / Consejo", "¿Cómo se utiliza en Google Sheets?", "Ventaja y Prevención de Errores"],
      rows: [
        [
          "⌨️ Ctrl + Shift + V (Cmd + Shift + V en Mac)",
          "Pega siempre como 'Solo valores' los datos extraídos de bancos o de ficheros Excel externos.",
          "Evita sobreescribir las tipografías, colores, bordes y formatos condicionales de la plantilla."
        ],
        [
          "⌨️ Ctrl + K (Vincular documentos)",
          "Selecciona una celda (como el número de factura o un gasto) y pulsa Ctrl + K para añadir el enlace a su archivo PDF en Google Drive o a la web del proveedor.",
          "Auditoría y control documental instantáneo en 1 clic para ti y tu gestor."
        ],
        [
          "⌨️ Ctrl + Flecha / Ctrl + Inicio",
          "Ctrl + Flecha Abajo salta al último registro de una tabla sin hacer scroll manual. Ctrl + Inicio vuelve de inmediato a la casilla B2 de la hoja.",
          "Ahorra minutos de navegación en tablas con cientos de facturas o movimientos bancarios."
        ],
        [
          "💳 Truco: Límite de Póliza en 'Ajustes'",
          "Introduce en la hoja 'Ajustes' el límite contratado en pólizas de crédito o líneas de descuento bancario.",
          "El sistema calculará automáticamente tu 'Liquidez Total' sumando la línea no dispuesta sin falsear tu saldo de tesorería real."
        ],
        [
          "💾 Copias de Respaldo Históricas",
          "Al finalizar cada ejercicio o trimestre, ve a 'Archivo' > 'Descargar' > 'Microsoft Excel (.xlsx)' o 'Crear una copia'.",
          "Mantén una fotografía fija e inmutable de tus estados financieros cerrados para auditorías o comparativas interanuales."
        ]
      ]
    },
    {
      sectionTitle: "8. PREGUNTAS FRECUENTES (FAQS) Y RESOLUCIÓN DE DUDAS",
      sectionIcon: "❓",
      badge: "SOPORTE Y FAQS",
      headers: ["Pregunta Frecuente", "Explicación Detallada", "Solución / Canal de Ayuda"],
      rows: [
        [
          "❓ ¿Qué ocurre si renombro una pestaña de la plantilla?",
          "El motor del Dashboard localiza internamente las hojas mediante su identificador numérico inmutable (Sheet ID).",
          "Puedes renombrar pestañas como 'Gastos Fijos' o 'Ajustes' según la denominación de tu empresa sin que las macros ni fórmulas fallen."
        ],
        [
          "❓ ¿Se borran mis datos manuales al sincronizar con el conector ERP?",
          "En absoluto. Las hojas manuales ('Gastos Fijos', 'Bancos', 'Equipo', 'Ajustes') están totalmente segregadas del proceso de sincronización.",
          "El conector únicamente actualiza las hojas transaccionales importadas ('Ventas', 'Compras', 'Cobros', 'Pagos')."
        ],
        [
          "❓ ¿Cómo incluyo costes no registrados en el ERP (nóminas, autónomos, préstamos)?",
          "Utiliza la hoja 'Equipo' para el coste de empleados (bruto + Seguridad Social a cargo de empresa) y la hoja 'Gastos Fijos' para cuotas de autónomos, préstamos y suministros.",
          "El motor financiero suma ambas fuentes para calcular el gasto total real de tu actividad."
        ],
        [
          "❓ ¿Qué hago si alguien borra una fórmula o desconfigura una hoja?",
          "Accede al menú superior '📊 Panel financiero' > '⚙️ Superadmin' > '🛠️ Reparar Hojas'.",
          "El asistente restaurará todas las fórmulas nativas, nombres de rango y validaciones de datos sin tocar ninguno de tus registros."
        ],
        [
          "❓ ¿Cómo comparto el libro con mi equipo o asesor contable?",
          "Usa el botón estándar 'Compartir' de Google Sheets. Asigna rol de 'Lector' o 'Comentarista' si solo deben consultar.",
          "Las opciones críticas de modificación estructural están además protegidas mediante la contraseña de Superadmin creada durante la instalación."
        ],
        [
          "❓ ¿Dónde solicito soporte técnico o solicito conectores para mi ERP?",
          "SERVEIX ofrece soporte oficial y desarrollo de conectores independientes.",
          "Escríbenos a soporte@serveix.me o visita https://www.serveix.me. ¡Me sirve!"
        ]
      ]
    }
  ]);

  /**
   * Abre la ventana modal HTML interactiva con información, conectores y manual operativo.
   */
  function showInfoModal() {
    const ui = getSafeUi_();
    if (!ui) return;

    const dev = getDeveloperInfo_();

    let licenseBadgeHtml = "";
    if (typeof AdBillboard !== "undefined") {
      const ads = AdBillboard.getAllAds();
      licenseBadgeHtml = ads.map(ad => {
        if (ad.isLicensed()) {
          return `<div class="license-badge license-active">✅ Conector ${ad.name} activado (Licencia comercial de SERVEIX · Actualizaciones incluidas)</div>`;
        }
        return `
          <div class="promo-box" style="border-left: 4px solid ${ad.brandColor || '#007da5'};">
            <div class="promo-badge">${ad.symbol || "🔌"} MÓDULO ${ad.name.toUpperCase()} · SERVEIX</div>
            <div class="promo-title">Conexión en 1 Clic · ${ad.claim}</div>
            <div class="promo-desc">
              ${ad.pitch} Conector desarrollado por <strong>SERVEIX</strong>. <strong>${ad.priceType} (${ad.price})</strong>.
            </div>
            <div class="promo-buttons">
              <a href="${ad.buyUrl}" target="_blank" class="promo-btn-buy">🛒 Comprar Licencia (${ad.price})</a>
              <button type="button" class="promo-btn-activate" onclick="handleActivateLicense()">🔑 Activar Clave</button>
            </div>
            <div style="font-size: 0.68rem; color: #cbd5e1; margin-top: 10px; line-height: 1.35; opacity: 0.9;">
              ⚖️ <strong>Aviso legal:</strong> ${ad.legalDisclaimer ? ad.legalDisclaimer.summary : "Desarrollo independiente de SERVEIX."}
            </div>
          </div>
        `;
      }).join("");
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <base target="_top">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
            body {
              background-color: #f8fafc;
              color: #1e293b;
              padding: 20px;
              display: flex;
              flex-direction: column;
              gap: 14px;
            }
            .header {
              text-align: center;
              margin-bottom: 2px;
            }
            .header-icon {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 42px;
              height: 42px;
              border-radius: 12px;
              background-color: #e6f2f6;
              color: #007da5;
              font-size: 1.4rem;
              margin-bottom: 6px;
            }
            .header h2 {
              font-size: 1.2rem;
              font-weight: 700;
              color: #0f172a;
              letter-spacing: -0.02em;
            }
            .header p {
              font-size: 0.82rem;
              color: #64748b;
              margin-top: 2px;
            }
            /* Bloque promocional de módulos y conectores ERP */
            .promo-box {
              background: linear-gradient(135deg, #282848 0%, #1a1a32 100%);
              color: #ffffff;
              border-radius: 12px;
              padding: 14px 16px;
              box-shadow: 0 4px 14px -2px rgba(40, 40, 72, 0.45);
              border-left: 4px solid #FD6C00;
            }
            .promo-badge {
              display: inline-flex;
              align-items: center;
              gap: 4px;
              font-size: 0.68rem;
              font-weight: 700;
              letter-spacing: 0.05em;
              color: #FDA061;
              text-transform: uppercase;
              margin-bottom: 4px;
            }
            .promo-title {
              font-size: 0.95rem;
              font-weight: 700;
              margin-bottom: 4px;
              color: #ffffff;
            }
            .promo-desc {
              font-size: 0.78rem;
              color: #FED0B0;
              line-height: 1.35;
              margin-bottom: 10px;
            }
            .promo-desc strong {
              color: #ffffff;
            }
            .promo-buttons {
              display: flex;
              gap: 8px;
              align-items: center;
            }
            .promo-btn-buy {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              background: #FD6C00;
              color: #ffffff !important;
              text-decoration: none;
              font-size: 0.78rem;
              font-weight: 600;
              padding: 8px 14px;
              border-radius: 6px;
              transition: background 0.2s;
              box-shadow: 0 2px 6px rgba(253, 108, 0, 0.35);
            }
            .promo-btn-buy:hover {
              background: #FD893A;
            }
            .promo-btn-activate {
              background: rgba(255, 255, 255, 0.12);
              color: #ffffff;
              border: 1px solid rgba(255, 255, 255, 0.25);
              font-size: 0.78rem;
              font-weight: 600;
              padding: 7px 12px;
              border-radius: 6px;
              cursor: pointer;
              transition: background 0.2s;
            }
            .promo-btn-activate:hover {
              background: rgba(255, 255, 255, 0.22);
            }
            .license-badge {
              border-radius: 8px;
              padding: 10px 14px;
              font-size: 0.82rem;
              font-weight: 600;
              text-align: center;
            }
            .license-active {
              background: #f0fdf4;
              color: #166534;
              border: 1px solid #bbf7d0;
            }
            /* Botones de acción principales */
            .buttons-list {
              display: flex;
              flex-direction: column;
              gap: 10px;
            }
            .btn-card {
              display: flex;
              align-items: center;
              gap: 12px;
              width: 100%;
              padding: 12px 14px;
              border-radius: 10px;
              border: 1px solid #e2e8f0;
              background: #ffffff;
              color: #1e293b;
              cursor: pointer;
              transition: all 0.2s ease;
              text-align: left;
              box-shadow: 0 1px 3px rgba(0,0,0,0.03);
            }
            .btn-card:hover {
              transform: translateY(-2px);
              box-shadow: 0 5px 10px -2px rgba(0,0,0,0.06);
            }
            .btn-primary-card {
              border-color: #007da5;
              background: linear-gradient(135deg, #007da5 0%, #005d7b 100%);
              color: #ffffff;
            }
            .btn-primary-card:hover {
              background: linear-gradient(135deg, #005d7b 0%, #00455c 100%);
              box-shadow: 0 6px 12px -2px rgba(0, 125, 165, 0.35);
            }
            .card-icon {
              font-size: 1.4rem;
              display: flex;
              align-items: center;
              justify-content: center;
              flex-shrink: 0;
            }
            .card-texts {
              display: flex;
              flex-direction: column;
              gap: 2px;
            }
            .card-title {
              font-size: 0.9rem;
              font-weight: 600;
            }
            .card-subtitle {
              font-size: 0.75rem;
              opacity: 0.88;
            }
            .info-toggle-card {
              display: none;
              background: #ffffff;
              border-radius: 10px;
              padding: 12px 14px;
              border: 1px solid #e2e8f0;
              box-shadow: 0 2px 6px rgba(0,0,0,0.04);
              animation: fadeIn 0.2s ease-out;
              font-size: 0.8rem;
              color: #334155;
              line-height: 1.45;
              max-height: 250px;
              overflow-y: auto;
            }
            .info-toggle-card .card-heading {
              font-weight: 700;
              color: #0f172a;
              margin-bottom: 8px;
              display: flex;
              align-items: center;
              gap: 6px;
              font-size: 0.84rem;
            }
            .info-toggle-card .item-row {
              margin-bottom: 8px;
              padding-bottom: 6px;
              border-bottom: 1px solid #f1f5f9;
            }
            .info-toggle-card .item-row:last-child {
              margin-bottom: 0;
              padding-bottom: 0;
              border-bottom: none;
            }
            .info-toggle-card strong {
              color: #0f172a;
            }
            @keyframes fadeIn {
              from { opacity: 0; transform: translateY(-4px); }
              to { opacity: 1; transform: translateY(0); }
            }
            .dev-row {
              display: flex;
              justify-content: space-between;
              padding: 4px 0;
              border-bottom: 1px solid #f1f5f9;
              font-size: 0.82rem;
            }
            .dev-row:last-child {
              border-bottom: none;
            }
            .dev-label {
              font-weight: 600;
              color: #475569;
            }
            .dev-val {
              color: #0f172a;
              text-align: right;
            }
            .dev-val a {
              color: #007da5;
              text-decoration: none;
            }
            .dev-val a:hover {
              color: #005d7b;
              text-decoration: underline;
            }
            .dev-desc {
              margin-top: 8px;
              font-size: 0.75rem;
              color: #64748b;
              line-height: 1.35;
              background: #f8fafc;
              padding: 8px 10px;
              border-radius: 6px;
            }
            .status-container {
              min-height: 20px;
              text-align: center;
              font-size: 0.8rem;
              font-weight: 500;
            }
            .status-loading { color: #2563eb; }
            .status-success { color: #16a34a; }
            .status-error { color: #dc2626; }
            .footer-links {
              margin-top: 2px;
              text-align: center;
              font-size: 0.75rem;
              color: #64748b;
            }
            .footer-links a {
              color: #2563eb;
              text-decoration: none;
              font-weight: 500;
              cursor: pointer;
            }
            .footer-links a:hover {
              text-decoration: underline;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="header-icon">ℹ️</div>
            <h2>Información y soporte</h2>
            <div style="margin-top: 6px; font-size: 0.74rem; font-weight: 600; color: #007da5; background: #e6f2f6; padding: 4px 10px; border-radius: 20px; display: inline-block;">
              SERVEIX · ¡Me sirve!
            </div>
          </div>

          <!-- Módulos ERP / Valla Publicitaria -->
          ${licenseBadgeHtml}

          <div class="buttons-list">
            <!-- Botón 1: Hoja de Instrucciones -->
            <button type="button" class="btn-card btn-primary-card" onclick="handleOpenInstructions(false)">
              <div class="card-icon">📖</div>
              <div class="card-texts">
                <div class="card-title">Abrir manual</div>
                <div class="card-subtitle">Instalación, métricas, fiscalidad, workflows y FAQs</div>
              </div>
            </button>

            <!-- Botón 2: Consejos y atajos rápidos -->
            <button type="button" class="btn-card" onclick="handleToggleCard('tipsCard')">
              <div class="card-icon">💡</div>
              <div class="card-texts">
                <div class="card-title">Consejos y atajos de teclado</div>
                <div class="card-subtitle">Pegar solo valores, navegación y trucos Sheets</div>
              </div>
            </button>

            <!-- Botón 3: Regla fiscal y tesorería -->
            <button type="button" class="btn-card" onclick="handleToggleCard('fiscalCard')">
              <div class="card-icon">🏛️</div>
              <div class="card-texts">
                <div class="card-title">Reglas fiscales y tesorería</div>
                <div class="card-subtitle">Runway, provisión de IVA/IRPF y EBITDA vs Caja</div>
              </div>
            </button>

            <!-- Botón 4: Preguntas frecuentes -->
            <button type="button" class="btn-card" onclick="handleToggleCard('faqsCard')">
              <div class="card-icon">❓</div>
              <div class="card-texts">
                <div class="card-title">Preguntas frecuentes (FAQs)</div>
                <div class="card-subtitle">Renombrado de hojas, seguridad de datos y soporte</div>
              </div>
            </button>

            <!-- Botón 5: Información del Desarrollador -->
            <button type="button" class="btn-card" onclick="handleToggleCard('devDetailsCard')">
              <div class="card-icon">👨‍💻</div>
              <div class="card-texts">
                <div class="card-title">Desarrollador y contacto</div>
                <div class="card-subtitle">${dev.name} · ${dev.brand}</div>
              </div>
            </button>
          </div>

          <!-- Tarjeta 1: Consejos y Atajos -->
          <div id="tipsCard" class="info-toggle-card">
            <div class="card-heading">💡 Consejos y atajos de alta productividad</div>
            <div class="item-row">
              <strong>⌨️ Ctrl + Shift + V (Cmd + Shift + V en Mac):</strong> Pega siempre los datos bancarios o de Excel como «Solo valores» para no romper las fórmulas ni los estilos visuales de las hojas.
            </div>
            <div class="item-row">
              <strong>⌨️ Ctrl + K:</strong> Enlaza facturas en PDF de Google Drive o webs de banca online directamente en cualquier celda para auditoría inmediata.
            </div>
            <div class="item-row">
              <strong>⌨️ Ctrl + Flecha / Ctrl + Inicio:</strong> Salta instantáneamente al final de las tablas o vuelve a la casilla A1 sin perder tiempo haciendo scroll con el ratón.
            </div>
            <div class="item-row">
              <strong>🗂️ Clasificar Tipo de Flujo:</strong> Pulsa esta opción del menú tras añadir nuevos gastos; categorizará automáticamente en Operativo, Inversión o Financiación según el Plan General Contable.
            </div>
            <div class="item-row">
              <strong>💾 Copia de Respaldo:</strong> Guarda una copia periódica desde Archivo &gt; Crear una copia o descárgala en Excel (.xlsx) al cierre de cada trimestre como copia histórica.
            </div>
          </div>

          <!-- Tarjeta 2: Reglas Fiscales y Tesorería -->
          <div id="fiscalCard" class="info-toggle-card">
            <div class="card-heading">🏛️ Principios fiscales y de control de caja</div>
            <div class="item-row">
              <strong>🏛️ La bolsa de impuestos no es tu dinero:</strong> El IVA facturado y el IRPF retenido pertenecen a la Agencia Tributaria. El Dashboard los descuenta de tu «Caja Disponible» para evitar asfixias el día 20 del trimestre.
            </div>
            <div class="item-row">
              <strong>⏳ Runway (Meses de Colchón):</strong> Mide cuánto tiempo subsiste tu empresa a ritmo de gasto actual sin ingresar un solo euro más. Mantén el semáforo en verde (&gt; 6 meses) para garantizar solvencia.
            </div>
            <div class="item-row">
              <strong>💎 Beneficio vs Flujo de Caja:</strong> «La facturación es vanidad, el beneficio es cordura, la caja es la reina». Puedes tener beneficios contables y quebrar por falta de liquidez; vigila tu flujo neto mensual.
            </div>
            <div class="item-row">
              <strong>📅 Calendario tributario:</strong> 20 de abril, 20 de julio, 20 de octubre y 30 de enero son las fechas críticas de liquidación en España (Modelos 303, 111, 115).
            </div>
          </div>

          <!-- Tarjeta 3: FAQs Rápidas -->
          <div id="faqsCard" class="info-toggle-card">
            <div class="card-heading">❓ Preguntas frecuentes rápidas</div>
            <div class="item-row">
              <strong>❓ ¿Qué pasa si cambio el nombre de una pestaña?</strong> El sistema se apoya en identificadores numéricos inmutables (Sheet ID). Puedes personalizar nombres sin que se rompa el motor.
            </div>
            <div class="item-row">
              <strong>❓ ¿Se borran mis datos al sincronizar o actualizar?</strong> Nunca. Las tablas manuales (Bancos, Gastos Fijos, Equipo) son sagradas y están totalmente aisladas de las sincronizaciones del ERP.
            </div>
            <div class="item-row">
              <strong>❓ ¿Qué hago si alguien borra una fórmula por error?</strong> Ve a «📊 Panel financiero» &gt; «⚙️ Superadmin» &gt; «🛠️ Reparar Hojas». El script repara todas las fórmulas y rangos automáticamente sin tocar tus datos.
            </div>
            <div class="item-row">
              <strong>❓ ¿Cómo comparto el libro con mi gestor o contable?</strong> Usa el botón «Compartir» de Google Sheets. Las hojas del motor están protegidas y las opciones críticas requieren contraseña de Superadmin.
            </div>
          </div>

          <!-- Tarjeta 4: Desarrollador -->
          <div id="devDetailsCard" class="info-toggle-card">
            <div class="dev-row">
              <span class="dev-label">Desarrollador</span>
              <span class="dev-val">${dev.name}</span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Especialidad</span>
              <span class="dev-val" style="color: #007da5; font-weight: 600;">Control de Gestión & Conectores ERP</span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Marca / Proyecto</span>
              <span class="dev-val">${dev.brand}</span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Sitio Web</span>
              <span class="dev-val"><a href="${dev.website}" target="_blank">www.serveix.me</a></span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Email de Contacto</span>
              <span class="dev-val"><a href="mailto:${dev.email}">${dev.email}</a></span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Versión</span>
              <span class="dev-val">${dev.version}</span>
            </div>
            <div class="dev-desc">
              ${dev.description}
            </div>
            <div style="font-size: 0.72rem; color: #475569; background: #f1f5f9; padding: 10px 12px; border-radius: 8px; margin-top: 10px; line-height: 1.4; border-left: 3px solid #007da5;">
              <strong>Aviso legal y de responsabilidad:</strong> Esta plantilla de Google Sheets y sus conectores han sido desarrollados íntegramente por SERVEIX de forma independiente. Este producto no es un software oficial de los proveedores de ERPs ni cuenta con su soporte técnico directo. Los fabricantes de software de facturación o ERP no asumen responsabilidad alguna sobre la plantilla ni sobre el tratamiento o integridad de datos en la misma. El soporte y mantenimiento son responsabilidad exclusiva de SERVEIX (soporte@serveix.me).
            </div>
          </div>

          <div id="statusBox" class="status-container"></div>

          <div class="footer-links">
            ¿Deseas actualizar el contenido de la guía?
            <a onclick="handleOpenInstructions(true)">Regenerar manual completo</a>
          </div>

          <script>
            function setStatus(text, type) {
              var box = document.getElementById('statusBox');
              box.className = 'status-container ' + (type ? 'status-' + type : '');
              box.innerText = text;
            }

            function handleOpenInstructions(forceRebuild) {
              setStatus(forceRebuild ? 'Regenerando manual completo...' : 'Cargando hoja de instrucciones...', 'loading');

              google.script.run
                .withSuccessHandler(function(res) {
                  setStatus('¡Hoja lista! Redirigiendo...', 'success');
                  setTimeout(function() {
                    google.script.host.close();
                  }, 600);
                })
                .withFailureHandler(function(err) {
                  setStatus('Error: ' + (err.message || err), 'error');
                })
                .uiOpenInstructionsSheet(forceRebuild);
            }

            function handleActivateLicense() {
              google.script.host.close();
              google.script.run.uiActivateLicense();
            }

            function handleToggleCard(cardId) {
              var cards = ['tipsCard', 'fiscalCard', 'faqsCard', 'devDetailsCard'];
              cards.forEach(function(id) {
                var el = document.getElementById(id);
                if (!el) return;
                if (id === cardId) {
                  el.style.display = (el.style.display === 'block') ? 'none' : 'block';
                } else {
                  el.style.display = 'none';
                }
              });
            }
          </script>
        </body>
      </html>
    `;

    const htmlOutput = HtmlService.createHtmlOutput(htmlContent)
      .setWidth(500)
      .setHeight(560)
      .setTitle('Información y soporte · SERVEIX');

    ui.showModalDialog(htmlOutput, ' ');
  }

  /**
   * Construye el contenido visual estructurado y profesional del manual en la hoja.
   * Utiliza escritura masiva (setValues) para máxima velocidad y eficiencia.
   *
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja de cálculo donde escribir.
   */
  function buildInstructionsContent_(sheet) {
    sheet.clear();
    sheet.setHiddenGridlines(false);

    // Ajuste ergonómico de columnas para visualización óptima
    sheet.setColumnWidth(1, 24);   // Margen A
    sheet.setColumnWidth(2, 260);  // B: Concepto / Métrica / Pregunta
    sheet.setColumnWidth(3, 500);  // C: Descripción / Qué hace / Solución
    sheet.setColumnWidth(4, 420);  // D: Interpretación / Consejos / Reglas

    // Fila 2: Cabecera Principal del Manual
    const headerRange = sheet.getRange("B2:D2");
    headerRange.merge();
    headerRange.setValue("📖 MANUAL OPERATIVO Y GUÍA DE INTERPRETACIÓN DEL DASHBOARD");
    headerRange.setBackground(Styles.headers.default.background);
    headerRange.setFontColor(Styles.headers.default.foreground);
    headerRange.setFontWeight(Styles.headers.default.weight);
    headerRange.setFontSize(Styles.fonts.sizes.title);
    headerRange.setHorizontalAlignment("center");
    headerRange.setVerticalAlignment("middle");
    sheet.setRowHeight(2, 48);
    sheet.setRowHeight(3, 14); // Margen superior estético

    let currentRow = 4;

    INSTRUCTIONS_MANUAL.forEach(section => {
      // 1. Título de la Sección
      const sectionTitleRange = sheet.getRange(currentRow, 2, 1, 3);
      sectionTitleRange.merge();
      sectionTitleRange.setValue(`${section.sectionIcon}  ${section.sectionTitle}`);
      sectionTitleRange.setBackground(Styles.theme.primaryDark);
      sectionTitleRange.setFontColor("#ffffff");
      sectionTitleRange.setFontWeight("bold");
      sectionTitleRange.setFontSize(Styles.fonts.sizes.section);
      sectionTitleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(currentRow, 32);
      currentRow++;

      // 2. Cabecera de la Tabla
      const tableHeaderRange = sheet.getRange(currentRow, 2, 1, 3);
      tableHeaderRange.setValues([section.headers]);
      tableHeaderRange.setBackground(Styles.palette.neutral.border);
      tableHeaderRange.setFontColor(Styles.palette.neutral.darkText);
      tableHeaderRange.setFontWeight("bold");
      tableHeaderRange.setFontSize(Styles.fonts.sizes.small);
      tableHeaderRange.setVerticalAlignment("middle");
      sheet.setRowHeight(currentRow, 26);
      currentRow++;

      // 3. Filas de Contenido
      const rowCount = section.rows.length;
      const contentRange = sheet.getRange(currentRow, 2, rowCount, 3);
      contentRange.setValues(section.rows);
      contentRange.setWrap(true);
      contentRange.setVerticalAlignment("top");
      contentRange.setFontSize(Styles.fonts.sizes.small);

      // Formato de celdas: columna B destacada, bordes sutiles
      sheet.getRange(currentRow, 2, rowCount, 1).setFontWeight("bold").setFontColor(Styles.palette.neutral.darkText);
      sheet.getRange(currentRow, 3, rowCount, 2).setFontColor(Styles.palette.neutral.darkText);

      // Colores alternos suaves y ajuste de altura ergonómico
      for (let i = 0; i < rowCount; i++) {
        const rowNum = currentRow + i;
        const bg = (i % 2 === 0) ? Styles.palette.neutral.surface : Styles.palette.neutral.surfaceAlt;
        sheet.getRange(rowNum, 2, 1, 3).setBackground(bg);

        const rowData = section.rows[i];
        const maxLen = Math.max(
          (rowData[0] || "").length,
          (rowData[1] || "").length,
          (rowData[2] || "").length
        );
        const dynamicHeight = Math.max(56, Math.min(130, Math.ceil(maxLen / 48) * 18));
        sheet.setRowHeight(rowNum, dynamicHeight);
      }

      // Bordes exteriores suaves
      contentRange.setBorder(true, true, true, true, false, false, Styles.palette.neutral.divider, SpreadsheetApp.BorderStyle.SOLID);

      // Fila de separación entre secciones con altura sutil
      sheet.setRowHeight(currentRow + rowCount, 14);

      currentRow += rowCount + 1; // Espacio para la siguiente sección
    });

    // Fila final de cierre con pie de página institucional SERVEIX
    const footerRange = sheet.getRange(currentRow, 2, 1, 3);
    footerRange.merge();
    footerRange.setValue("SERVEIX · Soluciones que sirven, automatización e integración para Google · Soporte oficial: soporte@serveix.me · Web: https://www.serveix.me");
    footerRange.setBackground(Styles.palette.neutral.surfaceAlt);
    footerRange.setFontColor(Styles.palette.neutral.mutedText);
    footerRange.setFontSize(Styles.fonts.sizes.micro || 8);
    footerRange.setHorizontalAlignment("center");
    footerRange.setVerticalAlignment("middle");
    sheet.setRowHeight(currentRow, 30);

    try {
      sheet.setTabColor(Styles.tabColors.dashboard);
    } catch (e) { }
  }

  /**
   * Abre la hoja "Instrucciones". Si no existe o tiene la versión previa incompleta (< 70 filas),
   * la crea o actualiza automáticamente con el manual exhaustivo de 8 secciones.
   *
   * @param {boolean} [forceRebuild=false] Si es true, sobreescribe y regenera el manual completo.
   * @return {boolean} True al completar.
   */
  function openOrCreateInstructionsSheet(forceRebuild) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const primaryName = "Instrucciones";

    // Intentar buscar por nombre estándar o posibles variaciones / typos
    let sheet = ss.getSheetByName(primaryName) || ss.getSheetByName("Instruccuiones") || ss.getSheetByName("Manual");

    // Si aún no se encuentra por nombre, buscar si alguna hoja contiene el título del manual en B2
    if (!sheet) {
      const allSheets = ss.getSheets();
      for (let i = 0; i < allSheets.length; i++) {
        const s = allSheets[i];
        try {
          const val = s.getRange("B2").getValue();
          if (typeof val === "string" && val.indexOf("MANUAL OPERATIVO") !== -1) {
            sheet = s;
            break;
          }
        } catch (e) { }
      }
    }

    // Detecta si es una versión previa (< 70 filas) para auto-actualizarla a las 8 secciones completas
    const isOutdatedVersion = sheet && sheet.getLastRow() < 70;

    if (!sheet) {
      sheet = ss.insertSheet(primaryName);
      buildInstructionsContent_(sheet);
    } else if (forceRebuild === true || isOutdatedVersion) {
      buildInstructionsContent_(sheet);
    }

    // Activar y enfocar la pestaña
    ss.setActiveSheet(sheet);

    try {
      ss.toast("Manual de Instrucciones listo (8 secciones)", "ℹ️ Información", 4);
    } catch (e) { }

    return true;
  }

  /**
   * Muestra un cuadro de diálogo estándar con la información completa del desarrollador.
   */
  function showDeveloperInfo() {
    const ui = getSafeUi_();
    if (!ui) return;

    const dev = getDeveloperInfo_();

    let moduleText = "";
    if (typeof AdBillboard !== "undefined") {
      const ads = AdBillboard.getAllAds();
      moduleText = ads.map(ad => {
        return "🔌 Conector " + ad.name + " (" + (ad.partnerBadge || "SERVEIX") + "):\n" +
          "• Software: " + ad.name + " - «" + ad.claim + "»\n" +
          "• Valoración: " + ad.rating + "\n" +
          "• Licencia conector: " + ad.price + " (" + ad.priceType + ")\n" +
          "• Estado: " + (ad.isLicensed() ? "✅ Activado" : "🔒 No activado (Versión Base)") + "\n";
      }).join("\n");
    }

    const mensaje =
      "👨‍💻 INFORMACIÓN DEL SISTEMA Y CONECTORES\n" +
      "--------------------------------------------------\n" +
      "• Desarrollador: " + dev.name + "\n" +
      "• Marca: " + dev.brand + "\n" +
      "• Sitio Web: " + dev.website + "\n" +
      "• Contacto: " + dev.email + "\n" +
      "• Versión del Sistema: " + dev.version + "\n\n" +
      (moduleText ? moduleText + "\n" : "") +
      "⚖️ Aviso legal y de responsabilidad:\n" +
      "Esta plantilla de Google Sheets y sus conectores son creaciones independientes desarrolladas por SERVEIX. No son productos oficiales de las plataformas ERP ni cuentan con su soporte directo. Todo el soporte es gestionado exclusivamente por SERVEIX (soporte@serveix.me).\n\n" +
      "Descripción:\n" +
      dev.description;

    ui.alert("Información y soporte · SERVEIX", mensaje, ui.ButtonSet.OK);
  }

  return Object.freeze({
    showInfoModal,
    openOrCreateInstructionsSheet,
    showDeveloperInfo,
    rebuildInstructionsSheet: () => openOrCreateInstructionsSheet(true)
  });

})();

// ============================================================================
// PUENTES GLOBALES (Requeridos por Google Apps Script)
// ============================================================================

/** Abre el modal interactivo con los dos botones. Asigna esta función al botón gráfico. */
function uiShowInfoModal() {
  return InfoActions.showInfoModal();
}
function mostrarModalInformacion() {
  return InfoActions.showInfoModal();
}

/** Abre o crea la hoja de instrucciones directamente. */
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

/** Muestra directamente la alerta con la información del desarrollador. */
function uiShowDeveloperInfo() {
  return InfoActions.showDeveloperInfo();
}
function mostrarInfoDesarrollador() {
  return InfoActions.showDeveloperInfo();
}
