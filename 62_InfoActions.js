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
          "Se ejecuta desde el menú 'Panel Financiero' > 'Instalar Dashboard'. Crea y configura automáticamente todas las hojas necesarias (Ajustes, Dashboard, Cálculos, etc.) sin interferir con otras hojas del documento.",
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
      sectionTitle: "2. MODOS DE INSTALACIÓN Y SINCRONIZACIÓN",
      sectionIcon: "🔌",
      badge: "CONEXIÓN DE DATOS",
      headers: [
        "Modo / Proveedor",
        "Descripción del Flujo",
        "Cuándo Utilizarlo",
      ],
      rows: [
        [
          "🌱 Instalación Limpia (Sin Datos)",
          "Instala toda la infraestructura vacía sin registros ficticios. Las hojas operativas quedan listas para recibir datos y el Dashboard muestra ceros limpios.",
          "Elige este modo si vas a introducir datos directamente a mano o si vas a vincular tu ERP más adelante desde el menú 'Conectar proveedor'.",
        ],
        [
          "🧪 Modo Prueba / Demo (Mock ERP)",
          "Puebla el sistema con un paquete completo de facturas, clientes, compras y cobros simulados.",
          "Ideal para familiarizarse con el Dashboard, comprobar cómo cambian los semáforos de liquidez y aprender a interpretar las métricas sin riesgo.",
        ],
        [
          "🏢 Conectar con STEL Order (ERP Real)",
          "Requiere tu API Key y URL de acceso de STEL Order. Al validar la conexión, descarga ventas, compras, abonos, cobros y pagos con sus fechas de vencimiento reales.",
          "La API Key se almacena cifrada en propiedades de usuario. Cada sincronización clasifica automáticamente las facturas pagadas y pendientes.",
        ],
        [
          "🔁 Sincronizar Proveedor Activo",
          "Acción del menú principal que consulta el ERP y actualiza las bases de datos con los últimos movimientos emitidos o cobrados desde la última sincronización.",
          "Ejecútala al iniciar tu jornada o tras registrar cobros o pagos masivos en tu ERP para tener la foto de tesorería al día.",
        ],
      ],
    },
    {
      sectionTitle: "3. GUÍA DE BOTONES Y MENÚ 'PANEL FINANCIERO'",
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
          "Fuerza el recálculo completo de todas las métricas del motor ('03_Engine.js') y refresca visualmente las tarjetas, semáforos y listas del Dashboard.",
          "Úsalo tras añadir gastos fijos, nóminas en 'Equipo' o saldos en 'Bancos' para que los KPIs reflejen los cambios al instante.",
        ],
        [
          "🗂️ Clasificar Tipo de Flujo",
          "Analiza automáticamente los conceptos de las hojas 'Gastos Fijos' e 'Ingresos Recurrentes' y asigna si corresponden a flujo Operativo, de Inversión o de Financiación.",
          "Asegura que el cálculo de la 'Matriz_Cashflow' y el EBITDA no se distorsionen con gastos financieros o de capital.",
        ],
        [
          "🔀 Cambiar / Conectar Proveedor",
          "Permite modificar la API Key de tu ERP actual o alternar entre el entorno de pruebas (Mock) y tu cuenta de producción.",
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
          "🧹 Limpiar Datos (Superadmin)",
          "Elimina permanentemente los registros de las hojas de datos importados ('Ventas', 'Compras', etc.) respetando la estructura y tus hojas manuales.",
          "Requiere confirmación escrita explícita para evitar pérdidas involuntarias.",
        ],
        [
          "🗑️ Desinstalar Dashboard (Superadmin)",
          "Elimina las hojas del sistema, desprotege el archivo y resetea las propiedades internas, dejando el libro en su estado previo.",
          "Acción de máxima seguridad: requiere contraseña de administrador y confirmación de seguridad.",
        ],
        [
          "ℹ️ Información y Ayuda",
          "Abre el diálogo modal con acceso rápido a esta guía de instrucciones y a la tarjeta de contacto del desarrollador.",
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
  ]);

  /**
   * Abre la ventana modal HTML interactiva con la oferta del conector oficial y opciones.
   */
  function showInfoModal() {
    if (
      typeof UiActions !== "undefined" &&
      typeof UiActions.showMarketplace === "function"
    ) {
      return UiActions.showMarketplace({ context: "INFO" });
    }

    const ui = getSafeUi_();
    if (!ui) return false;

    if (typeof AdBillboard !== "undefined") {
      const htmlOutput = HtmlService.createHtmlOutput(
        AdBillboard.buildMarketplaceHtml({ context: "INFO" }),
      )
        .setWidth(560)
        .setHeight(500)
        .setTitle("🛒 Conectores ERP y Extensiones Oficiales");
      ui.showModalDialog(htmlOutput, " ");
      return true;
    }

    return false;
  }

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
function informacionYAyuda() {
  return InfoActions.showInfoModal();
}
function infoModal() {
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
function handleOpenInstructions(forceRebuild) {
  return InfoActions.openOrCreateInstructionsSheet(forceRebuild);
}
function uiShowDeveloperInfo() {
  return InfoActions.showDeveloperInfo();
}
function mostrarInfoDesarrollador() {
  return InfoActions.showDeveloperInfo();
}
