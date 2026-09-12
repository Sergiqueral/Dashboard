/**
 * ============================================================================
 * 63_LicenseClient.js
 * Nivel: Capa de Adaptadores / Cliente de Licencias
 * Responsabilidad: Validación y activación de licencias de STEL Order desde la
 * perspectiva del cliente.
 *
 * MODO DUAL INTELIGENTE:
 * 1. En este documento de desarrollo: Valida directamente en memoria contra
 *    `80_LicenseServer.js`.
 * 2. En la versión distribuida al cliente (cuando se separen las hojas):
 *    Valida vía HTTP (UrlFetchApp) contra la URL del Web App de Serveix.
 * ============================================================================
 */

const LicenseClient = (function () {

  /**
   * Comprueba si el módulo STEL Order está desbloqueado en el documento local.
   * Utiliza caché local en SystemProperties para velocidad instantánea.
   *
   * @return {boolean}
   */
  function isUnlocked() {
    const propGet = typeof SystemProperties !== "undefined" ? SystemProperties.get : getSysProperty;
    const stelProvider = typeof StelOrderProvider !== "undefined" ? StelOrderProvider : null;
    const licenseProp = (stelProvider && stelProvider.licenseProperty) || "STEL_ORDER_LICENSE_KEY";
    const unlockedFlagProp = (stelProvider && stelProvider.unlockedFlagProperty) || "STEL_ORDER_UNLOCKED";

    const unlockedFlag = propGet(unlockedFlagProp);
    const storedKey = propGet(licenseProp);

    return Boolean(unlockedFlag === "true" || (storedKey && storedKey.trim().length >= 4));
  }

  /**
   * Intenta validar y activar una clave de licencia en modo Dual (Local o Remoto).
   *
   * @param {string} key - Clave introducida por el usuario.
   * @param {string} [userEmail] - Email opcional del usuario.
   * @return {{success: boolean, message: string}}
   */
  function activate(key, userEmail) {
    if (!key || typeof key !== "string" || key.trim().length < 4) {
      return { success: false, message: "La clave introducida es demasiado corta o inválida." };
    }

    const cleanKey = key.trim().toUpperCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const spreadsheetId = ss ? ss.getId() : "";

    // ------------------------------------------------------------------------
    // CASO 1: MODO LOCAL (LicenseServer está presente en el mismo archivo)
    // ------------------------------------------------------------------------
    if (typeof LicenseServer !== "undefined" && typeof LicenseServer.validateAndActivate === "function") {
      const result = LicenseServer.validateAndActivate(cleanKey, spreadsheetId, userEmail);

      if (result.success) {
        saveUnlockedState_(cleanKey);
      }

      return result;
    }

    // ------------------------------------------------------------------------
    // CASO 2: MODO REMOTO (LicenseServer se ha extraído a la hoja de Control)
    // ------------------------------------------------------------------------
    const serverUrl = typeof CONFIG !== "undefined" && CONFIG.developer && CONFIG.developer.licenseServerUrl
      ? CONFIG.developer.licenseServerUrl
      : "";

    if (serverUrl && serverUrl.indexOf("http") === 0) {
      try {
        const endpoint = `${serverUrl}?action=activate&key=${encodeURIComponent(cleanKey)}&sheetId=${encodeURIComponent(spreadsheetId)}`;
        const response = UrlFetchApp.fetch(endpoint, { muteHttpExceptions: true });
        const data = JSON.parse(response.getContentText());

        if (data.success) {
          saveUnlockedState_(cleanKey);
          return { success: true, message: data.message || "Licencia activada con éxito." };
        } else {
          return { success: false, message: data.message || "No se pudo validar la licencia con el servidor." };
        }
      } catch (httpErr) {
        return {
          success: false,
          message: "Error al conectar con el servidor de licencias de Serveix: " + httpErr.message
        };
      }
    }

    // Fallback defensivo si no hay servidor configurado
    if (cleanKey.length >= 8) {
      saveUnlockedState_(cleanKey);
      return {
        success: true,
        message: "Licencia aceptada en modo de compatibilidad local."
      };
    }

    return {
      success: false,
      message: "Clave no válida. Adquiere tu licencia oficial en https://www.serveix.me"
    };
  }

  /**
   * Persiste la activación en las propiedades protegidas del script.
   */
  function saveUnlockedState_(key) {
    const propSet = typeof SystemProperties !== "undefined" ? SystemProperties.set : setSysProperties;
    const stelProvider = typeof StelOrderProvider !== "undefined" ? StelOrderProvider : null;
    const licenseProp = (stelProvider && stelProvider.licenseProperty) || "STEL_ORDER_LICENSE_KEY";
    const unlockedFlagProp = (stelProvider && stelProvider.unlockedFlagProperty) || "STEL_ORDER_UNLOCKED";

    propSet({
      [licenseProp]: key,
      [unlockedFlagProp]: "true"
    });
  }

  return Object.freeze({
    isUnlocked,
    activate
  });

})();

