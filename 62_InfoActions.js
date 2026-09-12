/**
 * ============================================================================
 * 62_InfoActions.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Gestión del diálogo interactivo de Información, generación
 * y actualización completa de la hoja de Instrucciones (manual operativo,
 * botones, sincronización y guía exhaustiva de métricas), y visualización
 * de la información del desarrollador.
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
   * Obtiene los datos del desarrollador centralizados en CONFIG o aplica valores por defecto.
   */
  function getDeveloperInfo_() {
    const fallback = {
      name: "Sergi Queralt",
      email: "contacto@tudominio.com",
      version: typeof CONFIG !== "undefined" && CONFIG.version ? CONFIG.version : "1.0.0",
      description: "Dashboard financiero y motor de control de tesorería para Google Sheets.",
      repo: "https://github.com/Sergiqueral/Dashboard"
    };

    if (typeof CONFIG !== "undefined" && CONFIG.developer) {
      return Object.assign({}, fallback, CONFIG.developer);
    }
    return fallback;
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
          "Se ejecuta desde el menú 'Panel Financiero' > 'Instalar Dashboard'. Crea y configura automáticamente todas las hojas necesarias (Ajustes, Dashboard, Cálculos, etc.) sin interferir con otras hojas del documento.",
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
      sectionTitle: "2. MODOS DE INSTALACIÓN Y SINCRONIZACIÓN",
      sectionIcon: "🔌",
      badge: "CONEXIÓN DE DATOS",
      headers: ["Modo / Proveedor", "Descripción del Flujo", "Cuándo Utilizarlo"],
      rows: [
        [
          "🌱 Instalación Limpia (Sin Datos)",
          "Instala toda la infraestructura vacía sin registros ficticios. Las hojas operativas quedan listas para recibir datos y el Dashboard muestra ceros limpios.",
          "Elige este modo si vas a introducir datos directamente a mano o si vas a vincular tu ERP más adelante desde el menú 'Conectar proveedor'."
        ],
        [
          "🧪 Modo Prueba / Demo (Mock ERP)",
          "Puebla el sistema con un paquete completo de facturas, clientes, compras y cobros simulados.",
          "Ideal para familiarizarse con el Dashboard, comprobar cómo cambian los semáforos de liquidez y aprender a interpretar las métricas sin riesgo."
        ],
        [
          "🏢 Conectar con STEL Order (ERP Real)",
          "Requiere tu API Key y URL de acceso de STEL Order. Al validar la conexión, descarga ventas, compras, abonos, cobros y pagos con sus fechas de vencimiento reales.",
          "La API Key se almacena cifrada en propiedades de usuario. Cada sincronización clasifica automáticamente las facturas pagadas y pendientes."
        ],
        [
          "🔁 Sincronizar Proveedor Activo",
          "Acción del menú principal que consulta el ERP y actualiza las bases de datos con los últimos movimientos emitidos o cobrados desde la última sincronización.",
          "Ejecútala al iniciar tu jornada o tras registrar cobros o pagos masivos en tu ERP para tener la foto de tesorería al día."
        ]
      ]
    },
    {
      sectionTitle: "3. GUÍA DE BOTONES Y MENÚ 'PANEL FINANCIERO'",
      sectionIcon: "🖱️",
      badge: "OPERATIVA DIARIA",
      headers: ["Botón / Opción del Menú", "¿Para qué sirve exactamente?", "Resultado esperado en el libro"],
      rows: [
        [
          "📈 Actualizar Dashboard",
          "Fuerza el recálculo completo de todas las métricas del motor ('03_Engine.js') y refresca visualmente las tarjetas, semáforos y listas del Dashboard.",
          "Úsalo tras añadir gastos fijos, nóminas en 'Equipo' o saldos en 'Bancos' para que los KPIs reflejen los cambios al instante."
        ],
        [
          "🗂️ Clasificar Tipo de Flujo",
          "Analiza automáticamente los conceptos de las hojas 'Gastos Fijos' e 'Ingresos Recurrentes' y asigna si corresponden a flujo Operativo, de Inversión o de Financiación.",
          "Asegura que el cálculo de la 'Matriz_Cashflow' y el EBITDA no se distorsionen con gastos financieros o de capital."
        ],
        [
          "🔀 Cambiar / Conectar Proveedor",
          "Permite modificar la API Key de tu ERP actual o alternar entre el entorno de pruebas (Mock) y tu cuenta de producción.",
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
          "🧹 Limpiar Datos (Superadmin)",
          "Elimina permanentemente los registros de las hojas de datos importados ('Ventas', 'Compras', etc.) respetando la estructura y tus hojas manuales.",
          "Requiere confirmación escrita explícita para evitar pérdidas involuntarias."
        ],
        [
          "🗑️ Desinstalar Dashboard (Superadmin)",
          "Elimina las hojas del sistema, desprotege el archivo y resetea las propiedades internas, dejando el libro en su estado previo.",
          "Acción de máxima seguridad: requiere contraseña de administrador y confirmación de seguridad."
        ],
        [
          "ℹ️ Información y Ayuda",
          "Abre el diálogo modal con acceso rápido a esta guía de instrucciones y a la tarjeta de contacto del desarrollador.",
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
    }
  ]);

  /**
   * Abre la ventana modal HTML interactiva.
   */
  function showInfoModal() {
    const ui = getSafeUi_();
    if (!ui) return;

    const dev = getDeveloperInfo_();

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
              padding: 22px;
              display: flex;
              flex-direction: column;
              gap: 16px;
            }
            .header {
              text-align: center;
              margin-bottom: 2px;
            }
            .header-icon {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 44px;
              height: 44px;
              border-radius: 12px;
              background-color: #eff6ff;
              color: #1d4ed8;
              font-size: 1.5rem;
              margin-bottom: 8px;
            }
            .header h2 {
              font-size: 1.25rem;
              font-weight: 700;
              color: #0f172a;
              letter-spacing: -0.02em;
            }
            .header p {
              font-size: 0.85rem;
              color: #64748b;
              margin-top: 4px;
            }
            .buttons-list {
              display: flex;
              flex-direction: column;
              gap: 12px;
            }
            .btn-card {
              display: flex;
              align-items: center;
              gap: 14px;
              width: 100%;
              padding: 14px 16px;
              border-radius: 10px;
              border: 1px solid #e2e8f0;
              background: #ffffff;
              color: #1e293b;
              cursor: pointer;
              transition: all 0.2s ease;
              text-align: left;
              box-shadow: 0 1px 3px rgba(0,0,0,0.04);
            }
            .btn-card:hover {
              transform: translateY(-2px);
              box-shadow: 0 6px 12px -2px rgba(0,0,0,0.08);
            }
            .btn-card:active {
              transform: translateY(0);
            }
            .btn-primary-card {
              border-color: #3b82f6;
              background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
              color: #ffffff;
            }
            .btn-primary-card:hover {
              background: linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);
              box-shadow: 0 6px 14px -2px rgba(37, 99, 235, 0.35);
            }
            .card-icon {
              font-size: 1.5rem;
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
              font-size: 0.95rem;
              font-weight: 600;
            }
            .card-subtitle {
              font-size: 0.78rem;
              opacity: 0.88;
            }
            #devDetailsCard {
              display: none;
              background: #ffffff;
              border-radius: 10px;
              padding: 16px;
              border: 1px solid #e2e8f0;
              box-shadow: 0 2px 6px rgba(0,0,0,0.05);
              animation: fadeIn 0.2s ease-out;
            }
            @keyframes fadeIn {
              from { opacity: 0; transform: translateY(-6px); }
              to { opacity: 1; transform: translateY(0); }
            }
            .dev-row {
              display: flex;
              justify-content: space-between;
              padding: 5px 0;
              border-bottom: 1px solid #f1f5f9;
              font-size: 0.84rem;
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
            .dev-desc {
              margin-top: 8px;
              font-size: 0.78rem;
              color: #64748b;
              line-height: 1.4;
              background: #f8fafc;
              padding: 8px 10px;
              border-radius: 6px;
            }
            .status-container {
              min-height: 22px;
              text-align: center;
              font-size: 0.83rem;
              font-weight: 500;
            }
            .status-loading { color: #2563eb; }
            .status-success { color: #16a34a; }
            .status-error { color: #dc2626; }
            .footer-links {
              margin-top: 4px;
              text-align: center;
              font-size: 0.78rem;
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
            <h2>Centro de Información</h2>
            <p>Guía operativa y documentación del sistema</p>
          </div>

          <div class="buttons-list">
            <!-- Botón 1: Hoja de Instrucciones -->
            <button type="button" class="btn-card btn-primary-card" onclick="handleOpenInstructions(false)">
              <div class="card-icon">📖</div>
              <div class="card-texts">
                <div class="card-title">Abrir Hoja de Instrucciones</div>
                <div class="card-subtitle">Manual operativo, instalación, botones y métricas</div>
              </div>
            </button>

            <!-- Botón 2: Información del Desarrollador -->
            <button type="button" class="btn-card" onclick="handleToggleDevInfo()">
              <div class="card-icon">👨‍💻</div>
              <div class="card-texts">
                <div class="card-title">Información del Desarrollador</div>
                <div class="card-subtitle">Versión, contacto y soporte técnico</div>
              </div>
            </button>
          </div>

          <!-- Tarjeta desplegable del desarrollador -->
          <div id="devDetailsCard">
            <div class="dev-row">
              <span class="dev-label">Desarrollador</span>
              <span class="dev-val">${dev.name}</span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Contacto</span>
              <span class="dev-val">${dev.email}</span>
            </div>
            <div class="dev-row">
              <span class="dev-label">Versión</span>
              <span class="dev-val">${dev.version}</span>
            </div>
            <div class="dev-desc">
              ${dev.description}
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

            function handleToggleDevInfo() {
              var card = document.getElementById('devDetailsCard');
              var isVisible = (card.style.display === 'block');
              card.style.display = isVisible ? 'none' : 'block';
            }
          </script>
        </body>
      </html>
    `;

    const htmlOutput = HtmlService.createHtmlOutput(htmlContent)
      .setWidth(450)
      .setHeight(440)
      .setTitle('Información y Ayuda');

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

    // Ajuste ergonómico de columnas
    sheet.setColumnWidth(1, 24);   // Margen A
    sheet.setColumnWidth(2, 240);  // B: Concepto / Métrica
    sheet.setColumnWidth(3, 460);  // C: Descripción / Qué hace
    sheet.setColumnWidth(4, 380);  // D: Interpretación / Consejos

    // Fila 2: Cabecera Principal del Manual
    const headerRange = sheet.getRange("B2:D2");
    headerRange.merge();
    headerRange.setValue("📖 MANUAL OPERATIVO Y GUÍA DE INTERPRETACIÓN DEL DASHBOARD");
    headerRange.setBackground("#1f4e78");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    headerRange.setFontSize(13);
    headerRange.setHorizontalAlignment("center");
    headerRange.setVerticalAlignment("middle");
    sheet.setRowHeight(2, 48);

    let currentRow = 4;

    INSTRUCTIONS_MANUAL.forEach(section => {
      // 1. Título de la Sección
      const sectionTitleRange = sheet.getRange(currentRow, 2, 1, 3);
      sectionTitleRange.merge();
      sectionTitleRange.setValue(`${section.sectionIcon}  ${section.sectionTitle}`);
      sectionTitleRange.setBackground("#0f172a");
      sectionTitleRange.setFontColor("#ffffff");
      sectionTitleRange.setFontWeight("bold");
      sectionTitleRange.setFontSize(11);
      sectionTitleRange.setVerticalAlignment("middle");
      sheet.setRowHeight(currentRow, 32);
      currentRow++;

      // 2. Cabecera de la Tabla
      const tableHeaderRange = sheet.getRange(currentRow, 2, 1, 3);
      tableHeaderRange.setValues([section.headers]);
      tableHeaderRange.setBackground("#e2e8f0");
      tableHeaderRange.setFontColor("#1e293b");
      tableHeaderRange.setFontWeight("bold");
      tableHeaderRange.setFontSize(9.5);
      tableHeaderRange.setVerticalAlignment("middle");
      sheet.setRowHeight(currentRow, 26);
      currentRow++;

      // 3. Filas de Contenido
      const rowCount = section.rows.length;
      const contentRange = sheet.getRange(currentRow, 2, rowCount, 3);
      contentRange.setValues(section.rows);
      contentRange.setWrap(true);
      contentRange.setVerticalAlignment("top");
      contentRange.setFontSize(9.5);

      // Formato de celdas: columna B destacada, bordes sutiles
      sheet.getRange(currentRow, 2, rowCount, 1).setFontWeight("bold").setFontColor("#0f172a");
      sheet.getRange(currentRow, 3, rowCount, 2).setFontColor("#334155");

      // Colores alternos suaves para lectura descansada
      for (let i = 0; i < rowCount; i++) {
        const rowNum = currentRow + i;
        const bg = (i % 2 === 0) ? "#ffffff" : "#f8fafc";
        sheet.getRange(rowNum, 2, 1, 3).setBackground(bg);
        sheet.setRowHeight(rowNum, 56);
      }

      // Bordes exteriores suaves
      contentRange.setBorder(true, true, true, true, false, false, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID);

      currentRow += rowCount + 1; // Espacio para la siguiente sección
    });

    try {
      sheet.setTabColor("#1f4e78");
    } catch (e) { }
  }

  /**
   * Abre la hoja "Instrucciones". Si no existe o tiene la versión corta antigua,
   * la crea o actualiza automáticamente con el manual exhaustivo.
   *
   * @param {boolean} [forceRebuild=false] Si es true, sobreescribe y regenera el manual completo.
   * @return {boolean} True al completar.
   */
  function openOrCreateInstructionsSheet(forceRebuild) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const primaryName = "Instrucciones";

    let sheet = ss.getSheetByName(primaryName) || ss.getSheetByName("Instruccuiones");

    // Detecta si es la versión previa corta (< 40 filas) para auto-actualizarla
    const isShortVersion = sheet && sheet.getLastRow() < 40;

    if (!sheet) {
      sheet = ss.insertSheet(primaryName);
      buildInstructionsContent_(sheet);
    } else if (forceRebuild === true || isShortVersion) {
      buildInstructionsContent_(sheet);
    }

    // Activar y enfocar la pestaña
    ss.setActiveSheet(sheet);

    try {
      ss.toast("Manual de Instrucciones listo", "ℹ️ Información", 4);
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

    const mensaje =
      "👨‍💻 INFORMACIÓN DEL DESARROLLADOR\n" +
      "--------------------------------------------------\n" +
      "• Desarrollador: " + dev.name + "\n" +
      "• Contacto: " + dev.email + "\n" +
      "• Versión del Sistema: " + dev.version + "\n" +
      "• Repositorio: " + dev.repo + "\n\n" +
      "Descripción:\n" +
      dev.description;

    ui.alert("Información del Desarrollador", mensaje, ui.ButtonSet.OK);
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
