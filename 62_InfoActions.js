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
    // ... [EL CONTENIDO DEL MANUAL SE MANTIENE EXACTAMENTE IGUAL - LO OMITO PARA NO ALARGAR INNECESARIAMENTE, COPIA TU ARRAY INSTRUCTIONS_MANUAL AQUÍ] ...
    // Nota: Por cuestiones de espacio en la respuesta, inserta aquí tu variable INSTRUCTIONS_MANUAL tal cual la tienes en tu código original.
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
