/**
 * 04_SecurityConfig.js
 * Nivel: Configuración / Seguridad
 * Responsabilidad: Definir políticas declarativas de seguridad y control de acceso.
 * NO almacena contraseñas reales, solo define dónde buscarlas y qué acciones proteger.
 */

/**
 * Configuración general de seguridad (nombres de propiedades y valores por defecto).
 */
const SECURITY_CONFIG = Object.freeze({
  superadminPasswordProperty: "SUPERADMIN_PASSWORD",
  defaultSuperadminPassword: "0000"
});

/**
 * Catálogo de acciones protegidas.
 * Si una acción aparece aquí, el middleware `withSuperadmin` exigirá la contraseña.
 * Usamos Object.freeze en cada sub-objeto para evitar mutaciones maliciosas.
 */
const PROTECTED_ACTIONS = Object.freeze({
  RESET_DATA: Object.freeze({
    label: "Limpiar datos",
    destructive: true
  }),
  INSTALL: Object.freeze({
    label: "Instalar sistema",
    destructive: true
  }),
  UNINSTALL: Object.freeze({
    label: "Desinstalar sistema",
    destructive: true
  })
});