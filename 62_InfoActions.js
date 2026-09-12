/**
 * ============================================================================
 * 62_InfoActions.js
 * Nivel: Capa de Presentación (UI)
 * Responsabilidad: Gestión del diálogo interactivo de Información, navegación
 * y creación automática de la hoja de Instrucciones, y visualización de la
 * información del desarrollador.
 * Patrón: Namespace (IIFE) + Puentes Globales para compatibilidad con botones
 * gráficos y menús de Google Apps Script.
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
   * Abre la ventana modal HTML con los dos botones:
   * 1. Abrir/Crear Hoja de Instrucciones
   * 2. Información del Desarrollador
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
              opacity: 0.85;
            }
            /* Tarjeta de Desarrollador desplegable */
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
          </style>
        </head>
        <body>
          <div class="header">
            <div class="header-icon">ℹ️</div>
            <h2>Centro de Información</h2>
            <p>Selecciona la opción que deseas consultar</p>
          </div>

          <div class="buttons-list">
            <!-- Botón 1: Hoja de Instrucciones -->
            <button type="button" class="btn-card btn-primary-card" onclick="handleOpenInstructions()">
              <div class="card-icon">📖</div>
              <div class="card-texts">
                <div class="card-title">Abrir Hoja de Instrucciones</div>
                <div class="card-subtitle">Accede a la guía de uso y manual operativo</div>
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

          <!-- Tarjeta de Información Técnica del Desarrollador -->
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

          <script>
            function setStatus(text, type) {
              var box = document.getElementById('statusBox');
              box.className = 'status-container ' + (type ? 'status-' + type : '');
              box.innerText = text;
            }

            function handleOpenInstructions() {
              setStatus('Cargando hoja de instrucciones...', 'loading');

              google.script.run
                .withSuccessHandler(function(res) {
                  setStatus('¡Hoja lista! Redirigiendo...', 'success');
                  setTimeout(function() {
                    google.script.host.close();
                  }, 700);
                })
                .withFailureHandler(function(err) {
                  setStatus('Error: ' + (err.message || err), 'error');
                })
                .uiOpenInstructionsSheet();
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
      .setHeight(430)
      .setTitle('Información');

    ui.showModalDialog(htmlOutput, ' ');
  }

  /**
   * Abre la hoja "Instrucciones". Si todavía no existe, la crea con una estructura
   * visual limpia, títulos y secciones profesionales, y la activa.
   *
   * @return {boolean} True si la hoja se activó o creó correctamente.
   */
  function openOrCreateInstructionsSheet() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const primaryName = "Instrucciones";

    // Búsqueda resiliente (por si ya existía con alguna variante tipográfica)
    let sheet = ss.getSheetByName(primaryName) || ss.getSheetByName("Instruccuiones");

    if (!sheet) {
      // 1. Crear la hoja
      sheet = ss.insertSheet(primaryName);

      // 2. Asignar color corporativo a la pestaña
      try {
        sheet.setTabColor("#1f4e78");
      } catch (e) {
        // Ignorar si la versión de API no admite setTabColor
      }

      // 3. Estructura visual y márgenes
      sheet.setHiddenGridlines(false);
      sheet.setColumnWidth(1, 24);   // Margen columna A
      sheet.setColumnWidth(2, 28);   // Margen icono
      sheet.setColumnWidth(3, 620);  // Contenido principal
      sheet.setColumnWidth(4, 180);  // Columna secundaria / notas

      // Fila 2: Cabecera Principal
      const headerRange = sheet.getRange("B2:D2");
      headerRange.merge();
      headerRange.setValue("📖 GUÍA DE USO Y FUNCIONAMIENTO DEL DASHBOARD");
      headerRange.setBackground("#1f4e78");
      headerRange.setFontColor("#ffffff");
      headerRange.setFontWeight("bold");
      headerRange.setFontSize(13);
      headerRange.setHorizontalAlignment("center");
      headerRange.setVerticalAlignment("middle");
      sheet.setRowHeight(2, 46);

      // Helper para bloques de sección
      function writeSection(startRow, icon, title, description, items) {
        sheet.getRange(startRow, 2).setValue(icon).setFontSize(14).setHorizontalAlignment("center");
        sheet.getRange(startRow, 3).setValue(title).setFontWeight("bold").setFontSize(11).setFontColor("#0f172a");
        sheet.setRowHeight(startRow, 26);

        sheet.getRange(startRow + 1, 3).setValue(description).setFontColor("#475569").setFontSize(10);
        sheet.setRowHeight(startRow + 1, 22);

        let currentRow = startRow + 2;
        items.forEach(item => {
          sheet.getRange(currentRow, 3).setValue("• " + item).setFontColor("#334155").setFontSize(9.5);
          sheet.setRowHeight(currentRow, 20);
          currentRow++;
        });

        return currentRow + 1; // Siguiente fila libre con espacio
      }

      // Secciones explicativas
      let nextRow = 4;

      nextRow = writeSection(
        nextRow,
        "🎯",
        "1. Propósito del Sistema",
        "Este Dashboard consolida automáticamente tus ventas, compras, cobros, pagos y tesorería en tiempo real.",
        [
          "Permite visualizar la liquidez disponible, posición neta y runway en meses.",
          "Controla la morosidad de clientes y los compromisos pendientes con proveedores.",
          "Ofrece previsiones de tesorería y alertas fiscales automatizadas."
        ]
      );

      nextRow = writeSection(
        nextRow,
        "⚙️",
        "2. Configuración y Operación Diaria",
        "El flujo de trabajo habitual se gestiona principalmente desde el menú superior 'Panel Financiero':",
        [
          "Hoja 'Ajustes': Define tus objetivos de margen, reservas de seguridad y parámetros de sincronización.",
          "Hojas operativas ('Gastos Fijos', 'Bancos', 'Equipo'): Completa los importes y datos recurrentes.",
          "Menú 'Actualizar Dashboard': Recalcula todas las métricas tras introducir nuevos datos."
        ]
      );

      nextRow = writeSection(
        nextRow,
        "🔄",
        "3. Sincronización con tu ERP / Proveedor",
        "Si dispones de un proveedor de datos externo conectado (ej. STEL Order o Mock ERP):",
        [
          "Usa 'Sincronizar proveedor activo' en el menú superior para traer las últimas facturas y pagos.",
          "El sistema valida y clasifica automáticamente los movimientos para el motor de cálculo."
        ]
      );

      nextRow = writeSection(
        nextRow,
        "👨‍💻",
        "4. Asistencia y Soporte Técnico",
        "Para dudas sobre fórmulas, personalizaciones o incidencias técnicas:",
        [
          "Puedes consultar los datos del desarrollador desde el botón 'Información' en cualquier momento.",
          "Recuerda no alterar las fórmulas protegidas de las hojas del sistema para evitar inconsistencias."
        ]
      );
    }

    // Activar y enfocar la hoja
    ss.setActiveSheet(sheet);

    // Notificación toast informativa
    try {
      ss.toast("Hoja de Instrucciones lista", "ℹ️ Información", 4);
    } catch (e) {
      // Ignorar en entornos sin soporte de toast
    }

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
    showDeveloperInfo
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
function uiOpenInstructionsSheet() {
  return InfoActions.openOrCreateInstructionsSheet();
}
function abrirInstrucciones() {
  return InfoActions.openOrCreateInstructionsSheet();
}
function abrirOcrearHojaInstrucciones() {
  return InfoActions.openOrCreateInstructionsSheet();
}

/** Muestra directamente la alerta con la información del desarrollador. */
function uiShowDeveloperInfo() {
  return InfoActions.showDeveloperInfo();
}
function mostrarInfoDesarrollador() {
  return InfoActions.showDeveloperInfo();
}

