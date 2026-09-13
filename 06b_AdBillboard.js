/**
 * ============================================================================
 * 06b_AdBillboard.js - VALLA PUBLICITARIA Y CATÁLOGO COMERCIAL DINÁMICO
 * ============================================================================
 *
 * Propósito:
 * Centralizar y desacoplar todas las ofertas comerciales, publicidad y
 * metadatos de módulos de conexión con ERPs desarrollados por SERVEIX.
 *
 * Principios de Arquitectura:
 * 1. Independencia Total del Core: El Dashboard limpio no asume que el usuario usa
 *    ningún ERP específico; cualquier conector se presenta como una oferta modular.
 * 2. Transparencia Legal: Separa con total claridad la autoría de SERVEIX
 *    frente a las marcas comerciales de los ERPs (Solution Partner independiente).
 * 3. Descubrimiento Dinámico: Los anuncios se obtienen de los proveedores
 *    físicamente instalados o desde el Servidor de Licencias de SERVEIX.
 */

const AdBillboard = (function () {
  "use strict";

  /** Catálogo comercial predeterminado de respaldo (fallback agnóstico) */
  const DEFAULT_OFFERS = Object.freeze([
    Object.freeze({
      id: "STEL_ORDER",
      name: "STEL Order",
      symbol: "🦍",
      brandColor: "#FD6C00",
      secondaryColor: "#282848",
      badge: "Solution Partner de STEL Order",
      claim: "Haz tu negocio y tu vida más fáciles",
      rating: "4,9/5 (+3.000 reseñas)",
      pitch:
        "Sincroniza tus facturas, cobros y compras de STEL Order directamente con el Dashboard en 1 clic.",
      developer: "SERVEIX (Solution Partner independiente)",
      price: "10 €",
      priceType: "Pago único de por vida",
      buyUrl: "https://www.serveix.me",
      licenseKeyProperty: "STEL_ORDER_LICENSE_KEY",
      unlockedFlagProperty: "STEL_ORDER_UNLOCKED",
      disclaimerProperty: "DISCLAIMER_ACCEPTED_STEL_ORDER",
      legalDisclaimerTitle: "🛑 AVISO LEGAL Y CONDICIONES DE CONEXIÓN API",
      legalDisclaimerSummary:
        "Desarrollo independiente de SERVEIX. No oficial de STEL Order.",
      legalClauses: [
        "1. Autoría y Propiedad: Esta plantilla y su conector han sido desarrollados íntegramente por SERVEIX de forma independiente. SERVEIX es Solution Partner independiente. No es un software oficial de STEL Order.",
        "2. Deslinde de Responsabilidad: El fabricante de STEL Order no ha intervenido en este desarrollo, no ofrece soporte técnico sobre esta plantilla y se desmarca de cualquier responsabilidad sobre la integridad de datos, latencias o incidencias derivadas del uso de su API.",
        "3. Soporte y Mantenimiento: Cualquier consulta o incidencia técnica es gestionada exclusivamente por SERVEIX (info@serveix.me).",
      ],
      isInstalled: () => isStelOrderInstalled(),
      isLicensed: () => {
        if (typeof SystemProperties !== "undefined") {
          return (
            SystemProperties.get("STEL_ORDER_UNLOCKED") === "true" ||
            Boolean(SystemProperties.get("STEL_ORDER_LICENSE_KEY"))
          );
        }
        return false;
      },
    }),
  ]);

  /**
   * Comprueba si el módulo conector de STEL Order está instalado físicamente en el proyecto.
   * Totalmente desacoplado: no asume rutas locales rígidas.
   * @return {boolean}
   */
  function isStelOrderInstalled() {
    if (typeof StelOrderProvider !== "undefined") return true;
    if (
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.hasProvider === "function"
    ) {
      return ProviderGateway.hasProvider("STEL_ORDER");
    }
    return false;
  }

  /**
   * Construye un modelo de anuncio a partir de un adaptador de proveedor instalado.
   * @param {Object} provider Adaptador registrado.
   * @return {Object|null}
   */
  function buildAdFromProvider_(provider) {
    if (!provider || !provider.id) return null;
    const manifest =
      typeof provider.getManifest === "function" ? provider.getManifest() : {};
    const partner = provider.partner || manifest.partner || {};
    const commercial = provider.commercial || manifest.commercial || {};

    const id = provider.id;
    const name = partner.name || provider.label || id;

    return Object.freeze({
      id: id,
      name: name,
      symbol: partner.symbol || provider.symbol || "🔌",
      brandColor: partner.brandColor || provider.brandColor || "#007da5",
      secondaryColor:
        partner.secondaryColor || provider.secondaryColor || "#1e293b",
      badge: partner.badge || commercial.partnerBadge || "Conector ERP",
      claim: partner.claim || commercial.claim || "",
      rating: partner.rating || commercial.rating || "",
      pitch:
        commercial.description ||
        `Sincroniza en tiempo real transacciones contables con tu cuenta de ${name}.`,
      developer:
        commercial.developer || "SERVEIX (Solution Partner independiente)",
      price: commercial.price || "10 €",
      priceType:
        commercial.licenseType || "Licencia de por vida con actualizaciones",
      buyUrl:
        commercial.checkoutUrl || commercial.buyUrl || "https://www.serveix.me",
      licenseKeyProperty: provider.licenseProperty || `${id}_LICENSE_KEY`,
      unlockedFlagProperty: provider.unlockedFlagProperty || `${id}_UNLOCKED`,
      disclaimerProperty: `DISCLAIMER_ACCEPTED_${id}`,

      isInstalled: function () {
        return (
          typeof ProviderGateway !== "undefined" &&
          ProviderGateway.hasProvider(id)
        );
      },

      isLicensed: function () {
        try {
          if (
            typeof ProviderGateway !== "undefined" &&
            ProviderGateway.isProviderUnlocked
          ) {
            return ProviderGateway.isProviderUnlocked(id);
          }
          if (typeof SystemProperties !== "undefined") {
            return SystemProperties.get(`${id}_UNLOCKED`) === "true";
          }
        } catch (e) {}
        return false;
      },

      legalDisclaimer: Object.freeze({
        title: "🛑 AVISO LEGAL Y CONDICIONES DE CONEXIÓN API",
        summary:
          commercial.legalNotice ||
          `Desarrollo independiente de SERVEIX. No oficial de ${name}.`,
        clauses: Object.freeze([
          `1. Autoría y Propiedad: Esta plantilla y su conector han sido desarrollados íntegramente por SERVEIX de forma independiente. SERVEIX es Solution Partner independiente. No es un software oficial de ${name}.`,
          `2. Deslinde de Responsabilidad: El fabricante de ${name} no ha intervenido en este desarrollo, no ofrece soporte técnico sobre esta plantilla y se desmarca de cualquier responsabilidad sobre la integridad de datos, latencias o incidencias derivadas del uso de su API.`,
          `3. Soporte y Mantenimiento: Cualquier consulta o incidencia técnica es gestionada exclusivamente por SERVEIX (info@serveix.me).`,
        ]),
        propertyKey: `DISCLAIMER_ACCEPTED_${id}`,
      }),
    });
  }

  /**
   * Construye un modelo de anuncio a partir de los datos recibidos del servidor remoto de SERVEIX.
   * @param {Object} remote Objeto de anuncio remoto.
   * @return {Object|null}
   */
  function buildAdFromRemote_(remote) {
    if (!remote || !remote.id) return null;
    const id = remote.id;
    const name = remote.name || id;

    return Object.freeze({
      id: id,
      name: name,
      symbol: remote.symbol || "🔌",
      brandColor: remote.brandColor || "#007da5",
      secondaryColor: remote.secondaryColor || "#1e293b",
      badge: remote.badge || "Módulo ERP",
      claim: remote.claim || "",
      rating: remote.rating || "",
      pitch: remote.pitch || `Sincroniza tus datos de gestión con ${name}.`,
      developer: remote.developer || "SERVEIX",
      price: remote.price || "10 €",
      priceType: remote.priceType || "Licencia comercial con actualizaciones",
      buyUrl: remote.buyUrl || "https://www.serveix.me",
      licenseKeyProperty: remote.licenseKeyProperty || `${id}_LICENSE_KEY`,
      unlockedFlagProperty: remote.unlockedFlagProperty || `${id}_UNLOCKED`,
      disclaimerProperty: `DISCLAIMER_ACCEPTED_${id}`,

      isInstalled: function () {
        return (
          typeof ProviderGateway !== "undefined" &&
          ProviderGateway.hasProvider(id)
        );
      },

      isLicensed: function () {
        try {
          if (
            typeof ProviderGateway !== "undefined" &&
            ProviderGateway.isProviderUnlocked
          ) {
            return ProviderGateway.isProviderUnlocked(id);
          }
          if (typeof SystemProperties !== "undefined") {
            return SystemProperties.get(`${id}_UNLOCKED`) === "true";
          }
        } catch (e) {}
        return false;
      },

      legalDisclaimer: Object.freeze({
        title:
          remote.legalDisclaimerTitle ||
          "🛑 AVISO LEGAL Y CONDICIONES DE CONEXIÓN API",
        summary:
          remote.legalDisclaimerSummary ||
          `Desarrollo independiente de SERVEIX. No oficial de ${name}.`,
        clauses: Object.freeze(
          Array.isArray(remote.legalClauses)
            ? remote.legalClauses
            : [
                `1. Autoría y Propiedad: Esta plantilla y conector han sido desarrollados íntegramente por SERVEIX de forma independiente.`,
                `2. Deslinde de Responsabilidad: El fabricante de ${name} no ofrece soporte técnico sobre esta plantilla ni asume responsabilidad por el uso de su API.`,
                `3. Soporte y Mantenimiento: Gestionado exclusivamente por SERVEIX (info@serveix.me).`,
              ],
        ),
        propertyKey: `DISCLAIMER_ACCEPTED_${id}`,
      }),
    });
  }

  /**
   * Sincroniza el catálogo de anuncios y ofertas comerciales directamente
   * desde el Servidor Maestro de SERVEIX si hay conectividad.
   *
   * @param {string} [serverUrl]
   * @return {boolean}
   */
  function syncRemoteAds(serverUrl) {
    try {
      let url = serverUrl;
      if (!url && typeof SystemProperties !== "undefined") {
        url = SystemProperties.get("SERVEIX_LICENSE_SERVER_URL");
      }
      if (
        !url &&
        typeof CONFIG !== "undefined" &&
        CONFIG.developer &&
        CONFIG.developer.licenseServerUrl
      ) {
        url = CONFIG.developer.licenseServerUrl;
      }
      if (!url || typeof UrlFetchApp === "undefined") return false;

      const fullUrl =
        url + (url.indexOf("?") === -1 ? "?" : "&") + "action=getBillboard";
      const response = UrlFetchApp.fetch(fullUrl, { muteHttpExceptions: true });
      if (response.getResponseCode() !== 200) return false;

      const payload = JSON.parse(response.getContentText());
      if (
        payload &&
        payload.success &&
        Array.isArray(payload.catalog) &&
        payload.catalog.length > 0
      ) {
        if (typeof SystemProperties !== "undefined") {
          SystemProperties.set(
            "SERVEIX_REMOTE_ADS_CACHE",
            JSON.stringify(payload.catalog),
          );
        }
        return true;
      }
    } catch (e) {
      console.warn(
        "No se pudo sincronizar la valla de anuncios remota:",
        e.message,
      );
    }
    return false;
  }

  /**
   * Obtiene todos los anuncios del catálogo combinando adaptadores instalados
   * y anuncios publicados en la valla remota de SERVEIX.
   *
   * @return {Array<Object>}
   */
  function getAllAds() {
    const adsMap = {};

    // 1. Anuncios de conectores físicamente instalados en el proyecto (excluyendo el proveedor de prueba MOCK)
    if (
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.getInstalledProviders === "function"
    ) {
      const installed = ProviderGateway.getInstalledProviders();
      installed.forEach((p) => {
        if (p.id === "MOCK_ERP") return;
        const ad = buildAdFromProvider_(p);
        if (ad) adsMap[ad.id] = ad;
      });
    }

    // 2. Anuncios remotos sincronizados desde la Valla de SERVEIX
    let remoteCatalog = null;
    try {
      if (typeof SystemProperties !== "undefined") {
        const cached = SystemProperties.get("SERVEIX_REMOTE_ADS_CACHE");
        if (cached) {
          remoteCatalog = JSON.parse(cached);
        }
      }
    } catch (_) {}

    if (Array.isArray(remoteCatalog)) {
      remoteCatalog.forEach((r) => {
        const ad = buildAdFromRemote_(r);
        if (ad) {
          // Si ya existe localmente instalado, fusionamos manteniendo los datos locales
          adsMap[ad.id] = Object.assign({}, ad, adsMap[ad.id] || {});
        }
      });
    }

    // 3. Catálogo comercial predeterminado de respaldo (STEL Order de SERVEIX)
    if (Object.keys(adsMap).length === 0) {
      DEFAULT_OFFERS.forEach((d) => {
        adsMap[d.id] = d;
      });
    }

    return Object.values(adsMap);
  }

  /**
   * Busca un anuncio por su identificador (ej. "MOCK_ERP").
   * @param {string} id
   * @return {Object|null}
   */
  function getAd(id) {
    if (!id) return null;
    const normalized = String(id).toUpperCase();
    return getAllAds().find((ad) => ad.id === normalized) || null;
  }

  /**
   * Obtiene únicamente los anuncios de módulos que aún no han sido licenciados.
   * @return {Array<Object>}
   */
  function getAvailableOffers() {
    return getAllAds().filter((ad) => !ad.isLicensed());
  }

  /**
   * Comprueba si el usuario ha aceptado el descargo de responsabilidad legal para un conector.
   * @param {string} id
   * @return {boolean}
   */
  function isDisclaimerAccepted(id) {
    const ad = getAd(id);
    if (!ad || !ad.disclaimerProperty) return true;
    try {
      if (typeof SystemProperties !== "undefined") {
        return SystemProperties.get(ad.disclaimerProperty) === "true";
      }
    } catch (e) {}
    return false;
  }

  /**
   * Registra la aceptación legal formal en las propiedades del sistema y en la hoja Logs.
   * @param {string} id
   * @return {boolean}
   */
  function recordDisclaimerAcceptance(id) {
    const ad = getAd(id);
    if (!ad) return false;
    try {
      if (typeof SystemProperties !== "undefined") {
        SystemProperties.set(ad.disclaimerProperty, "true");
        SystemProperties.set(
          ad.disclaimerProperty + "_DATE",
          new Date().toISOString(),
        );
      }
      if (typeof Storage !== "undefined" && typeof Storage.log === "function") {
        Storage.log(
          "OK",
          `Aceptación legal API (${ad.name})`,
          0,
          0,
          `Usuario aceptó condiciones legales y deslinde de responsabilidad de ${ad.name}.`,
        );
      }
      return true;
    } catch (e) {
      console.warn("No se pudo registrar la aceptación legal:", e);
      return false;
    }
  }

  /**
   * Renderiza el contenido HTML de la ventana modal de ofertas y extensiones.
   * @param {Object|string} [options] Contexto de invocación ("INSTALL", "INFO" o catálogo).
   * @return {string}
   */
  function buildMarketplaceHtml(options) {
    const context =
      (options && options.context) ||
      (typeof options === "string" ? options : "");
    const ads = getAllAds();

    const cardsHtml =
      ads.length > 0
        ? ads
            .map((ad) => {
              const isInstalled = ad.isInstalled();
              const isLicensed = ad.isLicensed();

              let statusBadge = "";
              let actionButton = "";

              if (isLicensed) {
                statusBadge = `<span class="badge-status badge-active">✅ Licencia Comercial Activa</span>`;
                actionButton = `<button class="btn-secondary" onclick="google.script.run.uiConfigureApiKey(); google.script.host.close();">⚙️ Configurar API Key</button>`;
              } else if (isInstalled) {
                statusBadge = `<span class="badge-status badge-pending">⚡ Módulo Instalado (Licencia Pendiente)</span>`;
                actionButton = `<a class="btn-primary" href="${ad.buyUrl}" target="_blank">🛒 Adquirir Licencia (${ad.price})</a>
                          <button class="btn-secondary" onclick="google.script.run.uiInstallExternalModule(); google.script.host.close();">🔑 Introducir Clave</button>`;
              } else {
                statusBadge = `<span class="badge-status badge-available">✨ Conector Disponible</span>`;
                actionButton = `<a class="btn-primary" href="${ad.buyUrl}" target="_blank">🛒 Comprar Conector (${ad.price})</a>
                          <button class="btn-secondary" onclick="google.script.run.uiInstallExternalModule(); google.script.host.close();">🔑 Ya tengo mi clave</button>`;
              }

              return `
          <div class="ad-card" style="border-left: 4px solid ${ad.brandColor || "#007da5"};">
            <div class="ad-header">
              <span class="ad-symbol">${ad.symbol || "🔌"}</span>
              <div class="ad-titles">
                <h3 class="ad-name">${ad.name}</h3>
                <span class="ad-claim">${ad.claim}</span>
              </div>
              ${statusBadge}
            </div>
            <p class="ad-pitch">${ad.pitch}</p>
            <div class="ad-meta">
              <span class="ad-rating">${ad.rating}</span>
              <span class="ad-price">${ad.price} <small>(${ad.priceType})</small></span>
            </div>
            <div class="ad-actions">
              ${actionButton}
            </div>
            <div class="ad-disclaimer">
              ⚖️ <strong>Aviso legal:</strong> ${ad.legalDisclaimer ? ad.legalDisclaimer.summary : "Desarrollo independiente de SERVEIX."}
            </div>
          </div>
        `;
            })
            .join("")
        : `
        <div style="text-align: center; padding: 40px 20px; background: #ffffff; border-radius: 12px; border: 1px dashed #cbd5e1;">
          <div style="font-size: 2.2rem; margin-bottom: 12px;">🔌</div>
          <h3 style="font-size: 1.1rem; color: #1e293b; margin-bottom: 6px;">Catálogo de Conectores ERP</h3>
          <p style="font-size: 0.85rem; color: #64748b; line-height: 1.4; max-width: 360px; margin: 0 auto 16px;">
            Conecta tu Dashboard con tu software de facturación y sincroniza tus cobros, pagos y facturas en tiempo real.
          </p>
          <a class="btn-primary" href="https://www.serveix.me" target="_blank" style="display: inline-block; padding: 8px 18px; border-radius: 8px; text-decoration: none; font-size: 0.85rem;">
            🌐 Explorar Conectores en www.serveix.me
          </a>
        </div>
      `;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <base target="_top">
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
            body { background: #f8fafc; color: #1e293b; padding: 20px; }
            .market-header { margin-bottom: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
            .market-header h2 { font-size: 1.25rem; font-weight: 700; color: #0f172a; }
            .market-header p { font-size: 0.85rem; color: #64748b; margin-top: 4px; }
            .ad-card { background: #ffffff; border-radius: 10px; padding: 18px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
            .ad-header { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
            .ad-symbol { font-size: 1.8rem; }
            .ad-titles { flex: 1; }
            .ad-name { font-size: 1.05rem; font-weight: 700; color: #0f172a; }
            .ad-claim { font-size: 0.8rem; color: #64748b; }
            .badge-status { font-size: 0.7rem; font-weight: 600; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; }
            .badge-active { background: #dcfce7; color: #15803d; }
            .badge-pending { background: #fef9c3; color: #854d0e; }
            .badge-available { background: #e0f2fe; color: #0369a1; }
            .ad-pitch { font-size: 0.85rem; color: #334155; line-height: 1.45; margin-bottom: 12px; }
            .ad-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; margin-bottom: 14px; padding-top: 8px; border-top: 1px solid #f1f5f9; }
            .ad-rating { font-weight: 600; color: #d97706; }
            .ad-price { font-weight: 700; color: #0f172a; font-size: 1rem; }
            .ad-price small { font-weight: 400; font-size: 0.75rem; color: #64748b; }
            .ad-actions { display: flex; gap: 10px; }
            .btn-primary { background: #007da5; color: #ffffff; border: none; padding: 9px 16px; border-radius: 6px; font-size: 0.85rem; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }
            .btn-primary:hover { background: #006687; }
            .btn-secondary { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; padding: 9px 16px; border-radius: 6px; font-size: 0.85rem; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
            .btn-secondary:hover { background: #e2e8f0; }
            .ad-disclaimer { margin-top: 10px; font-size: 0.7rem; color: #94a3b8; line-height: 1.35; }
          </style>
        </head>
        <body>
          <div class="market-header">
            <h2>🛒 Conectores ERP y Extensiones Oficiales</h2>
            <p>Módulos de sincronización en tiempo real desarrollados por SERVEIX</p>
          </div>
          ${cardsHtml}
          ${
            context === "INSTALL"
              ? `
            <div style="margin-top: 14px; padding-top: 14px; border-top: 1px solid #e2e8f0; text-align: center;">
              <button class="btn-primary" style="background: #10b981; width: 100%; padding: 11px 16px; font-size: 0.9rem; justify-content: center; cursor: pointer;" onclick="google.script.run.withSuccessHandler(function(){ google.script.host.close(); }).uiProceedCleanInstall();">
                🚀 Instalar Dashboard Base Gratuito (Modo Limpio)
              </button>
              <p style="font-size: 0.75rem; color: #64748b; margin-top: 6px;">
                Crea las hojas contables y fórmulas base sin coste. Podrás conectar STEL Order más adelante.
              </p>
            </div>
          `
              : context === "INFO"
                ? `
            <div style="margin-top: 14px; padding-top: 14px; border-top: 1px solid #e2e8f0; display: flex; gap: 10px;">
              <button class="btn-secondary" style="flex: 1; justify-content: center; font-weight: 600; cursor: pointer;" onclick="google.script.run.withSuccessHandler(function(){ google.script.host.close(); }).uiOpenInstructionsSheet(false);">
                📖 Abrir Manual e Instrucciones de Uso
              </button>
              <button class="btn-secondary" style="width: auto; justify-content: center; cursor: pointer;" onclick="google.script.host.close();">
                Cerrar
              </button>
            </div>
          `
                : `
            <div style="margin-top: 14px; padding-top: 14px; border-top: 1px solid #e2e8f0; text-align: right;">
              <button class="btn-secondary" style="width: auto; cursor: pointer;" onclick="google.script.host.close();">Cerrar</button>
            </div>
          `
          }
        </body>
      </html>
    `;
  }

  return Object.freeze({
    syncRemoteAds,
    getAllAds,
    getAd,
    getAvailableOffers,
    isDisclaimerAccepted,
    recordDisclaimerAcceptance,
    buildMarketplaceHtml,
    isStelOrderInstalled,
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.AdBillboard = AdBillboard;
}
