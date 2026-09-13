/**
 * ============================================================================
 * 06b_AdBillboard.js - VALLA PUBLICITARIA Y CATÁLOGO COMERCIAL DE EXTENSIONES
 * ============================================================================
 *
 * Propósito:
 * Centralizar y desacoplar todas las ofertas comerciales, publicidad y
 * metadatos de módulos de conexión con ERPs (STEL Order, Holded, Factusol, etc.)
 * desarrollados por SERVEIX.
 *
 * Principios de Arquitectura:
 * 1. Independencia del Core: El Dashboard limpio no asume que el usuario usa
 *    ningún ERP específico; cualquier conector se presenta como una oferta modular.
 * 2. Transparencia Legal: Separa con total claridad la autoría de SERVEIX
 *    frente a las marcas comerciales de los ERPs (ej. Solution Partner).
 * 3. Escalabilidad Multi-ERP: Permite añadir nuevos conectores registrando su
 *    ficha en CATALOG sin tocar el resto del sistema.
 */

const AdBillboard = (function () {
  "use strict";

  /**
   * CATÁLOGO DE MÓDULOS Y CONECTORES COMERCIALES DE SERVEIX
   */
  const CATALOG = [
    Object.freeze({
      id: "STEL_ORDER",
      name: "STEL Order",
      symbol: "🦍",
      brandColor: "#FD6C00",
      secondaryColor: "#282848",
      badge: "ERP en la nube & Móvil líder",
      claim: "«Haz tu negocio y tu vida más fácil»",
      rating: "4,9/5 ⭐ (+3.000 reseñas)",
      pitch: "Sincroniza en tiempo real facturas emitidas, compras, abonos, cobros, pagos y tesorería con tu cuenta de STEL Order.",
      developer: "SERVEIX (Solution Partner independiente)",
      price: "10 €",
      priceType: "Licencia de por vida con actualizaciones",
      buyUrl: "https://www.serveix.me",
      licenseKeyProperty: "STEL_ORDER_LICENSE_KEY",
      unlockedFlagProperty: "STEL_ORDER_UNLOCKED",
      disclaimerProperty: "DISCLAIMER_ACCEPTED_STEL_ORDER",

      // Comprueba si el código físico del adaptador está presente en el proyecto
      isInstalled: function () {
        return typeof StelOrderProvider !== "undefined" ||
          (typeof ProviderGateway !== "undefined" && ProviderGateway.hasProvider("STEL_ORDER"));
      },

      // Comprueba si la licencia comercial está activada en este documento
      isLicensed: function () {
        try {
          if (typeof Licensing !== "undefined" && typeof Licensing.isUnlocked === "function") {
            return Licensing.isUnlocked("STEL_ORDER");
          }
          if (typeof SystemProperties !== "undefined") {
            return SystemProperties.get("STEL_ORDER_UNLOCKED") === "true";
          }
        } catch (e) { }
        return false;
      },

      // Cláusula estricta de deslinde de responsabilidad exigida en la primera sincronización API
      legalDisclaimer: Object.freeze({
        title: "🛑 AVISO LEGAL Y CONDICIONES DE CONEXIÓN API",
        summary: "Desarrollo independiente de SERVEIX. STEL Order no es responsable de este conector ni de su uso mediante API.",
        clauses: Object.freeze([
          "1. Autoría y Propiedad: Esta plantilla y su conector han sido desarrollados íntegramente por SERVEIX de forma independiente. SERVEIX es Solution Partner de STEL Order. No es un software oficial de STEL Order.",
          "2. Deslinde de Responsabilidad: STEL Order no ha intervenido en este desarrollo, no ofrece soporte técnico sobre esta plantilla y se desmarca de cualquier responsabilidad sobre la integridad de datos, latencias o incidencias derivadas del uso de su API.",
          "3. Soporte y Mantenimiento: Cualquier consulta o incidencia técnica es gestionada exclusivamente por SERVEIX (soporte@serveix.me)."
        ]),
        propertyKey: "DISCLAIMER_ACCEPTED_STEL_ORDER"
      })
    })
  ];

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
      if (!url && typeof CONFIG !== "undefined" && CONFIG.developer && CONFIG.developer.licenseServerUrl) {
        url = CONFIG.developer.licenseServerUrl;
      }
      if (!url || typeof UrlFetchApp === "undefined") return false;

      const fullUrl = url + (url.indexOf("?") === -1 ? "?" : "&") + "action=getBillboard";
      const response = UrlFetchApp.fetch(fullUrl, { muteHttpExceptions: true });
      if (response.getResponseCode() !== 200) return false;

      const payload = JSON.parse(response.getContentText());
      if (payload && payload.success && Array.isArray(payload.catalog) && payload.catalog.length > 0) {
        if (typeof SystemProperties !== "undefined") {
          SystemProperties.set("SERVEIX_REMOTE_ADS_CACHE", JSON.stringify(payload.catalog));
        }
        return true;
      }
    } catch (e) {
      console.warn("No se pudo sincronizar la valla de anuncios remota:", e.message);
    }
    return false;
  }

  /**
   * Obtiene todos los anuncios del catálogo, actualizados con la caché remota si existe.
   * @return {Array<Object>}
   */
  function getAllAds() {
    let remoteCatalog = null;
    try {
      if (typeof SystemProperties !== "undefined") {
        const cached = SystemProperties.get("SERVEIX_REMOTE_ADS_CACHE");
        if (cached) {
          remoteCatalog = JSON.parse(cached);
        }
      }
    } catch (_) {}

    if (!remoteCatalog || !Array.isArray(remoteCatalog)) {
      return CATALOG;
    }

    return CATALOG.map(localAd => {
      const remote = remoteCatalog.find(r => r && r.id === localAd.id);
      if (!remote) return localAd;

      return Object.assign({}, localAd, {
        price: remote.price || localAd.price,
        claim: remote.claim || localAd.claim,
        rating: remote.rating || localAd.rating,
        pitch: remote.pitch || localAd.pitch,
        buyUrl: remote.buyUrl || localAd.buyUrl
      });
    });
  }

  /**
   * Busca un anuncio por su identificador.
   * @param {string} id - Ej. "STEL_ORDER"
   * @return {Object|null}
   */
  function getAd(id) {
    if (!id) return null;
    const normalized = String(id).toUpperCase();
    return CATALOG.find(ad => ad.id === normalized) || null;
  }

  /**
   * Obtiene únicamente los anuncios de módulos que aún no han sido licenciados.
   * @return {Array<Object>}
   */
  function getAvailableOffers() {
    return CATALOG.filter(ad => !ad.isLicensed());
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
    } catch (e) { }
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
        SystemProperties.set(ad.disclaimerProperty + "_DATE", new Date().toISOString());
      }
      if (typeof Storage !== "undefined" && typeof Storage.log === "function") {
        Storage.log(
          "OK",
          `Aceptación legal API (${ad.name})`,
          0,
          0,
          `Usuario aceptó condiciones legales y deslinde de responsabilidad de ${ad.name}.`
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
   * @return {string}
   */
  function buildMarketplaceHtml() {
    const ads = getAllAds();
    const cardsHtml = ads.map(ad => {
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
        <div class="ad-card" style="border-left: 4px solid ${ad.brandColor || '#007da5'};">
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
          <div class="ad-legal">
            <small>⚖️ <strong>Aviso legal:</strong> ${ad.legalDisclaimer ? ad.legalDisclaimer.summary : "Desarrollo independiente de SERVEIX."}</small>
          </div>
        </div>
      `;
    }).join("");

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <base target="_top">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f8fafc;
            color: #1e293b;
          }
          .marketplace-header {
            text-align: center;
            margin-bottom: 24px;
          }
          .marketplace-header h2 {
            margin: 0 0 6px 0;
            font-size: 20px;
            color: #0f172a;
          }
          .marketplace-header p {
            margin: 0;
            font-size: 13px;
            color: #64748b;
          }
          .ad-card {
            background: #ffffff;
            border-radius: 8px;
            padding: 16px 20px;
            margin-bottom: 16px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.08);
          }
          .ad-header {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 8px;
          }
          .ad-symbol {
            font-size: 24px;
          }
          .ad-titles {
            flex-grow: 1;
          }
          .ad-name {
            margin: 0;
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
          }
          .ad-claim {
            font-size: 11px;
            color: #64748b;
            font-style: italic;
          }
          .badge-status {
            font-size: 11px;
            font-weight: 600;
            padding: 3px 8px;
            border-radius: 12px;
          }
          .badge-active { background: #dcfce7; color: #166534; }
          .badge-pending { background: #fef3c7; color: #92400e; }
          .badge-available { background: #e0f2fe; color: #0369a1; }
          .ad-pitch {
            font-size: 13px;
            line-height: 1.4;
            color: #334155;
            margin: 8px 0 12px 0;
          }
          .ad-meta {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 12px;
            color: #64748b;
            margin-bottom: 12px;
            padding-bottom: 10px;
            border-bottom: 1px solid #f1f5f9;
          }
          .ad-price {
            font-weight: 700;
            font-size: 14px;
            color: #047857;
          }
          .ad-actions {
            display: flex;
            gap: 10px;
            align-items: center;
            margin-bottom: 10px;
          }
          .btn-primary {
            display: inline-block;
            background: #007da5;
            color: #ffffff;
            text-decoration: none;
            padding: 8px 14px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 600;
            border: none;
            cursor: pointer;
          }
          .btn-primary:hover { background: #006080; }
          .btn-secondary {
            display: inline-block;
            background: #f1f5f9;
            color: #334155;
            text-decoration: none;
            padding: 8px 14px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 600;
            border: 1px solid #cbd5e1;
            cursor: pointer;
          }
          .btn-secondary:hover { background: #e2e8f0; }
          .ad-legal {
            font-size: 11px;
            color: #94a3b8;
            line-height: 1.3;
          }
          .footer-note {
            text-align: center;
            font-size: 11px;
            color: #94a3b8;
            margin-top: 20px;
          }
        </style>
      </head>
      <body>
        <div class="marketplace-header">
          <h2>🚀 Conectores y Módulos ERP</h2>
          <p>Conecta tu software de facturación con el Dashboard mediante los conectores desarrollados por SERVEIX.</p>
        </div>
        ${cardsHtml}
        <div class="footer-note">
          SERVEIX · Soluciones de Control Financiero y Tesorería · www.serveix.me
        </div>
      </body>
      </html>
    `;
  }

  return Object.freeze({
    getAllAds,
    getAd,
    getAvailableOffers,
    isDisclaimerAccepted,
    recordDisclaimerAcceptance,
    syncRemoteAds,
    buildMarketplaceHtml
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.AdBillboard = AdBillboard;
}
