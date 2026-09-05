/**
 * Politicas declarativas de seguridad.
 * No contiene la contraseña: los secretos viven en Script Properties.
 */
const SECURITY_CONFIG = Object.freeze({
  superadminPasswordProperty: "MVP_SUPERADMIN_PASSWORD",
  defaultSuperadminPassword: "0000"
});

const PROTECTED_ACTIONS = Object.freeze({
  RESET_DATA: Object.freeze({ label: "Limpiar datos ", destructive: true }),
  INSTALL: Object.freeze({ label: "Instalar sistema", destructive: true }),
  UNINSTALL: Object.freeze({ label: "Desinstalar sistema", destructive: true })
});