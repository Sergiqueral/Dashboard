/**
 * 05_SystemError.js
 * Nivel: Infraestructura / Núcleo
 * Responsabilidad: Error estandarizado con código y contexto, para que los adaptadores
 * y la capa UI puedan reaccionar por tipo de fallo sin comparar texto de mensajes.
 */

const ErrorCodes = Object.freeze({
  NETWORK: "NETWORK",
  AUTH: "AUTH",
  RATE_LIMIT: "RATE_LIMIT",
  SERVER: "SERVER",
  TIMEOUT: "TIMEOUT",
  VALIDATION: "VALIDATION",
  NOT_FOUND: "NOT_FOUND",
  LICENSE_REQUIRED: "LICENSE_REQUIRED",
  ROLLBACK_FAILED: "ROLLBACK_FAILED",
  UNKNOWN: "UNKNOWN",
});

class SystemError extends Error {
  /**
   * @param {string} message Mensaje legible pensado para mostrarse tal cual al usuario.
   * @param {string=} code Uno de ErrorCodes.*; por defecto ErrorCodes.UNKNOWN.
   * @param {Object=} context Datos adicionales para diagnóstico (ej. { status: 401 }).
   */
  constructor(message, code, context) {
    super(message);
    this.name = "SystemError";
    this.code = code || ErrorCodes.UNKNOWN;
    this.context = context || null;

    if (typeof Error.captureStackTrace === "function") {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// Doble exportación: ámbito global de GAS y compatibilidad con V8 / pruebas unitarias
if (typeof globalThis !== "undefined") {
  globalThis.ErrorCodes = ErrorCodes;
  globalThis.SystemError = SystemError;
}
