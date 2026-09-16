/**
 * 03_SecurityConfig.js
 * Nivel: Configuración / Seguridad
 * Responsabilidad: Definir políticas declarativas de seguridad y control de acceso.
 * NO almacena contraseñas reales, solo define dónde buscarlas y qué acciones proteger.
 * Patrón: Namespace (IIFE) para evitar la contaminación del ámbito global.
 */

const Security = (function () {
  /**
   * Configuración general de seguridad (nombres de propiedades y valores por defecto).
   */
  const SETTINGS = Object.freeze({
    superadminPasswordProperty: "SUPERADMIN_PASSWORD",
  });

  /**
   * Catálogo de acciones protegidas.
   * Si una acción aparece aquí, el middleware `withSuperadmin` exigirá la contraseña.
   * Usamos Object.freeze en cada sub-objeto para evitar mutaciones maliciosas.
   */
  const POLICIES = Object.freeze({
    RESET_DATA: Object.freeze({
      get label() {
        return (
          (typeof UiText !== "undefined" && UiText.menu && UiText.menu.reset) ||
          "Limpiar datos"
        );
      },
      destructive: true,
    }),
    RESET_FORMATS: Object.freeze({
      get label() {
        return (
          (typeof UiText !== "undefined" &&
            UiText.menu &&
            UiText.menu.resetFormats) ||
          "Restablecer formato"
        );
      },
      destructive: false,
    }),
    INSTALL: Object.freeze({
      get label() {
        return (
          (typeof UiText !== "undefined" &&
            UiText.menu &&
            UiText.menu.install) ||
          "🚀 Instalar dashboard"
        );
      },
      destructive: true,
    }),
    REPAIR: Object.freeze({
      get label() {
        return (
          (typeof UiText !== "undefined" &&
            UiText.menu &&
            UiText.menu.repair) ||
          "Reparar hojas"
        );
      },
      destructive: false,
    }),
    RECONFIGURE: Object.freeze({
      get label() {
        return (
          (typeof UiText !== "undefined" &&
            UiText.menu &&
            UiText.menu.reconfigure) ||
          "Conectar / cambiar proveedor"
        );
      },
      destructive: false,
    }),
    UNINSTALL: Object.freeze({
      get label() {
        return (
          (typeof UiText !== "undefined" &&
            UiText.dialogs &&
            UiText.dialogs.uninstallSecurityPrompt) ||
          (typeof UiText !== "undefined" &&
            UiText.menu &&
            UiText.menu.uninstall) ||
          "Para desinstalar el sistema necesitas privilegios de Administrador. \nPor favor, introduce tu contraseña."
        );
      },
      destructive: true,
    }),
  });

  // Exponemos la API protegida del módulo de seguridad
  return Object.freeze({
    settings: SETTINGS,
    actions: POLICIES,

    /**
     * Busca la definición de una política por su clave (ej. "INSTALL")
     * @param {string} actionKey - El identificador de la acción protegida
     * @return {Object|undefined} La política de seguridad o undefined
     */
    getAction: (actionKey) => POLICIES[actionKey],
  });
})();

if (typeof globalThis !== "undefined") {
  globalThis.Security = Security;
}
