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

  /**
   * Determina si un conector o anuncio tiene una licencia activa.
   * Centraliza la verificación para cumplir con DRY y delega prioritariamente
   * en ProviderGateway.isProviderUnlocked sin duplicar ni hardcodear claves de prueba.
   *
   * @param {string} id - Identificador del conector/proveedor.
   * @param {string} [licenseProp] - Nombre de la propiedad de clave de licencia.
   * @param {string} [unlockedProp] - Nombre de la propiedad de bandera de desbloqueo.
   * @return {boolean}
   */
  function isAdLicensed_(id, licenseProp, unlockedProp) {
    try {
      if (
        typeof ProviderGateway !== "undefined" &&
        typeof ProviderGateway.isProviderUnlocked === "function"
      ) {
        if (
          typeof ProviderGateway.hasProvider === "function" &&
          ProviderGateway.hasProvider(id)
        ) {
          return ProviderGateway.isProviderUnlocked(id);
        }
        if (ProviderGateway.isProviderUnlocked(id)) {
          return true;
        }
      }
      if (typeof SystemProperties !== "undefined") {
        const propKey = licenseProp || `${id}_LICENSE_KEY`;
        const key = SystemProperties.get(propKey);

        if (
          typeof ProviderGateway !== "undefined" &&
          typeof ProviderGateway.isTestLicenseKey === "function"
        ) {
          if (ProviderGateway.isTestLicenseKey(key)) return true;
        }

        const propUnlocked = unlockedProp || `${id}_UNLOCKED`;
        return SystemProperties.get(propUnlocked) === "true";
      }
    } catch (_) {}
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
        return isAdLicensed_(
          id,
          provider.licenseProperty || `${id}_LICENSE_KEY`,
          provider.unlockedFlagProperty || `${id}_UNLOCKED`,
        );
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
        return isAdLicensed_(
          id,
          remote.licenseKeyProperty || `${id}_LICENSE_KEY`,
          remote.unlockedFlagProperty || `${id}_UNLOCKED`,
        );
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
          SystemProperties.set({
            SERVEIX_REMOTE_ADS_CACHE: JSON.stringify(payload.catalog),
          });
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

    // 1. Anuncios de conectores físicamente instalados en el proyecto
    if (
      typeof ProviderGateway !== "undefined" &&
      typeof ProviderGateway.getInstalledProviders === "function"
    ) {
      const installed = ProviderGateway.getInstalledProviders();
      installed.forEach((p) => {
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
   * Genera las reglas CSS de la interfaz modal del Marketplace.
   * @private
   * @param {Object} p - Paleta de colores resuelta.
   * @return {string}
   */
  function buildMarketplaceStyles_(p) {
    return `
      * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      body { background: ${p.neutralCanvas}; color: ${p.neutralDarkText}; padding: 20px; }
      .market-header { margin-bottom: 20px; border-bottom: 1px solid ${p.neutralBorder}; padding-bottom: 12px; }
      .market-header h2 { font-size: 1.25rem; font-weight: 700; color: ${p.neutralDarkText}; }
      .market-header p { font-size: 0.85rem; color: ${p.neutralMutedText}; margin-top: 4px; }
      .ad-card { background: ${p.neutralSurface}; border-radius: 10px; padding: 18px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); border: 1px solid ${p.neutralBorder}; }
      .ad-header { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
      .ad-symbol { font-size: 1.8rem; }
      .ad-titles { flex: 1; }
      .ad-name { font-size: 1.05rem; font-weight: 700; color: ${p.neutralDarkText}; }
      .ad-claim { font-size: 0.8rem; color: ${p.neutralMutedText}; }
      .badge-status { font-size: 0.7rem; font-weight: 600; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; }
      .badge-active { background: ${p.statusSuccess.bg}; color: ${p.statusSuccess.fg}; }
      .badge-pending { background: ${p.statusWarning.bg}; color: ${p.statusWarning.fg}; }
      .badge-available { background: ${p.brandPrimaryLight}; color: ${p.brandPrimary}; }
      .ad-pitch { font-size: 0.85rem; color: ${p.neutralDarkText}; line-height: 1.45; margin-bottom: 12px; }
      .ad-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; margin-bottom: 14px; padding-top: 8px; border-top: 1px solid ${p.neutralSurfaceAlt}; }
      .ad-rating { font-weight: 600; color: #d97706; }
      .ad-price { font-weight: 700; color: ${p.neutralDarkText}; font-size: 1rem; }
      .ad-price small { font-weight: 400; font-size: 0.75rem; color: ${p.neutralMutedText}; }
      .ad-actions { display: flex; gap: 10px; }
      .btn-primary { background: ${p.brandPrimary}; color: ${p.neutralWhite}; border: none; padding: 9px 16px; border-radius: 6px; font-size: 0.85rem; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }
      .btn-primary:hover { background: ${p.brandPrimaryDark}; }
      .btn-secondary { background: ${p.neutralSurfaceAlt}; color: ${p.neutralDarkText}; border: 1px solid ${p.neutralDivider}; padding: 9px 16px; border-radius: 6px; font-size: 0.85rem; font-weight: 500; cursor: pointer; }
      .btn-secondary:hover { background: ${p.neutralBorder}; }
      .ad-disclaimer { margin-top: 10px; font-size: 0.7rem; color: ${p.neutralLightText}; line-height: 1.35; }

      /* Tarjeta de Opciones Directas de Conexión (Manual / Pruebas) */
      .quick-options-card { background: ${p.neutralSurface}; border: 1.5px solid ${p.brandPrimary}; border-radius: 10px; padding: 16px; margin-bottom: 20px; box-shadow: 0 2px 6px rgba(0, 125, 165, 0.08); }
      .quick-options-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
      .quick-title { font-size: 0.95rem; font-weight: 700; color: ${p.neutralDarkText}; }
      .quick-badge { font-size: 0.7rem; font-weight: 700; padding: 3px 8px; border-radius: 12px; background: ${p.brandPrimaryLight}; color: ${p.brandPrimary}; text-transform: uppercase; }
      .quick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      @media (max-width: 500px) { .quick-grid { grid-template-columns: 1fr; } }
      .quick-option { background: ${p.neutralCanvas}; border: 1px solid ${p.neutralBorder}; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; }
      .quick-opt-title { font-size: 0.86rem; font-weight: 600; color: ${p.neutralDarkText}; margin-bottom: 6px; }
      .quick-opt-desc { font-size: 0.76rem; color: ${p.neutralMutedText}; line-height: 1.35; margin-bottom: 12px; flex: 1; }
      .quick-btn { width: 100%; font-size: 0.8rem; padding: 8px 12px; border-radius: 6px; text-align: center; box-sizing: border-box; }

      /* Divisor de Sección */
      .section-divider { display: flex; align-items: center; text-align: center; margin: 22px 0 16px; }
      .section-divider::before, .section-divider::after { content: ''; flex: 1; border-bottom: 1px solid ${p.neutralDivider}; }
      .divider-title { padding: 0 12px; font-size: 0.75rem; font-weight: 700; color: ${p.neutralMutedText}; text-transform: uppercase; letter-spacing: 0.5px; }

      /* Overlay de Carga Asíncrona */
      .loading-overlay { display: none; position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(255, 255, 255, 0.92); z-index: 9999; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
      .spinner { width: 34px; height: 34px; border: 3px solid ${p.brandPrimaryLight}; border-top-color: ${p.brandPrimary}; border-radius: 50%; animation: spin 0.8s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
    `;
  }

  /**
   * Renderiza el bloque HTML para una tarjeta de anuncio individual.
   * @private
   * @param {Object} ad - Modelo de anuncio.
   * @param {Object} p - Paleta de colores.
   * @return {string}
   */
  function renderAdCard_(ad, p) {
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
      <div class="ad-card" style="border-left: 4px solid ${ad.brandColor || p.brandPrimary};">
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
  }

  /**
   * Renderiza el estado vacío cuando no existen anuncios o conectores disponibles.
   * @private
   * @param {Object} p - Paleta de colores.
   * @return {string}
   */
  function renderEmptyState_(p) {
    return `
      <div style="text-align: center; padding: 40px 20px; background: ${p.neutralSurface}; border-radius: 12px; border: 1px dashed ${p.neutralDivider};">
        <div style="font-size: 2.2rem; margin-bottom: 12px;">🔌</div>
        <h3 style="font-size: 1.1rem; color: ${p.neutralDarkText}; margin-bottom: 6px;">Catálogo de Conectores ERP</h3>
        <p style="font-size: 0.85rem; color: ${p.neutralMutedText}; line-height: 1.4; max-width: 360px; margin: 0 auto 16px;">
          Conecta tu Dashboard con tu software de facturación y sincroniza tus cobros, pagos y facturas en tiempo real.
        </p>
        <a class="btn-primary" href="https://www.serveix.me" target="_blank" style="display: inline-block; padding: 8px 18px; border-radius: 8px; text-decoration: none; font-size: 0.85rem;">
          🌐 Explorar Conectores en www.serveix.me
        </a>
      </div>
    `;
  }

  /**
   * Renderiza el contenido HTML de la ventana modal de ofertas y extensiones.
   * @return {string}
   */
  function buildMarketplaceHtml() {
    const ads = getAllAds();
    const palette =
      typeof Styles !== "undefined" && Styles.palette ? Styles.palette : null;
    const p = {
      brandPrimary:
        palette && palette.brand ? palette.brand.primary : "#007da5",
      brandPrimaryDark:
        palette && palette.brand ? palette.brand.primaryDark : "#005d7b",
      brandPrimaryLight:
        palette && palette.brand ? palette.brand.primaryLight : "#e6f2f6",
      neutralCanvas:
        palette && palette.neutral ? palette.neutral.canvas : "#f8fafc",
      neutralSurface:
        palette && palette.neutral ? palette.neutral.surface : "#ffffff",
      neutralSurfaceAlt:
        palette && palette.neutral ? palette.neutral.surfaceAlt : "#f1f5f9",
      neutralBorder:
        palette && palette.neutral ? palette.neutral.border : "#e2e8f0",
      neutralDivider:
        palette && palette.neutral ? palette.neutral.divider : "#cbd5e1",
      neutralDarkText:
        palette && palette.neutral ? palette.neutral.darkText : "#1e293b",
      neutralMutedText:
        palette && palette.neutral ? palette.neutral.mutedText : "#64748b",
      neutralLightText:
        palette && palette.neutral ? palette.neutral.lightText : "#94a3b8",
      neutralWhite:
        palette && palette.neutral ? palette.neutral.white : "#ffffff",
      statusSuccess:
        palette && palette.status
          ? palette.status.success
          : { bg: "#dcfce7", fg: "#15803d" },
      statusWarning:
        palette && palette.status
          ? palette.status.warning
          : { bg: "#fef3c7", fg: "#b45309" },
    };

    const texts =
      typeof UiText !== "undefined" && UiText.dialogs ? UiText.dialogs : {};

    const contentHtml =
      ads.length > 0
        ? ads.map((ad) => renderAdCard_(ad, p)).join("")
        : renderEmptyState_(p);

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <base target="_top">
          <style>${buildMarketplaceStyles_(p)}</style>
        </head>
        <body>
          <div id="loading-overlay" class="loading-overlay">
            <div class="spinner"></div>
            <div id="loading-text" style="margin-top: 14px; font-weight: 600; font-size: 0.9rem; color: ${p.neutralDarkText};">Configurando...</div>
          </div>

          <div class="market-header">
            <h2>${texts.marketplaceHeaderTitle || "🚀 Conectores ERP y Opciones de Conexión"}</h2>
            <p>${texts.marketplaceHeaderSubtitle || "Configura tu origen de datos o sincroniza tus facturas y cobros automáticamente"}</p>
          </div>

          <!-- Opciones directas de conexión (Modo Manual / Pruebas) -->
          <div class="quick-options-card">
            <div class="quick-options-header">
              <h3 class="quick-title">${texts.marketplaceQuickOptionsTitle || "Opciones Directas de Conexión"}</h3>
              <span class="quick-badge">${texts.marketplaceQuickBadge || "⚡ Inicio Rápido"}</span>
            </div>
            <div class="quick-grid">
              <div class="quick-option">
                <div>
                  <div class="quick-opt-title">${texts.marketplaceManualTitle || "📝 Continuar sin proveedor (Datos Manuales)"}</div>
                  <div class="quick-opt-desc">${texts.marketplaceManualDesc || "Gestiona tus transacciones contables manualmente en las pestañas del libro con total privacidad y sin conexiones externas."}</div>
                </div>
                <button class="btn-secondary quick-btn" onclick="continueManual()">${texts.marketplaceManualButton || "📝 Usar Datos Manuales"}</button>
              </div>
              <div class="quick-option">
                <div>
                  <div class="quick-opt-title">${texts.marketplaceTestTitle || "🧪 Conectar ERP de pruebas"}</div>
                  <div class="quick-opt-desc">${texts.marketplaceTestDesc || "Simula sincronizaciones automáticas en tiempo real con datos de demostración para evaluar de inmediato el Dashboard."}</div>
                </div>
                <button class="btn-primary quick-btn" onclick="connectTestProvider()">${texts.marketplaceTestButton || "🧪 Conectar ERP de pruebas"}</button>
              </div>
            </div>
          </div>

          <div class="section-divider">
            <span class="divider-title">${texts.marketplaceCommercialSectionTitle || "🛒 Conectores ERP y Extensiones Oficiales"}</span>
          </div>

          ${contentHtml}

          <script>
            function setLoading(visible, text) {
              var el = document.getElementById('loading-overlay');
              var txt = document.getElementById('loading-text');
              if (el) el.style.display = visible ? 'flex' : 'none';
              if (txt && text) txt.innerText = text;
            }

            function continueManual() {
              setLoading(true, "Configurando modo manual...");
              if (typeof google !== "undefined" && google.script && google.script.run) {
                google.script.run
                  .withSuccessHandler(function() {
                    if (google.script.host && google.script.host.close) {
                      google.script.host.close();
                    }
                  })
                  .withFailureHandler(function(err) {
                    setLoading(false);
                    alert("Error: " + (err.message || err));
                  })
                  .uiContinueManual();
              } else {
                setLoading(false);
              }
            }

            function connectTestProvider() {
              setLoading(true, "Conectando ERP de pruebas...");
              if (typeof google !== "undefined" && google.script && google.script.run) {
                google.script.run
                  .withSuccessHandler(function() {
                    if (google.script.host && google.script.host.close) {
                      google.script.host.close();
                    }
                  })
                  .withFailureHandler(function(err) {
                    setLoading(false);
                    alert("Error: " + (err.message || err));
                  })
                  .uiConnectTestProvider();
              } else {
                setLoading(false);
              }
            }
          </script>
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
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.AdBillboard = AdBillboard;
}
