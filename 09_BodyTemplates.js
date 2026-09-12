/**
 * 09_BodyTemplates.js
 * Nivel: Configuración y Metadatos (Dominio Agnóstico)
 * Responsabilidad: Plantillas declarativas del cuerpo de cada tipo de hoja.
 * Patrón: Namespace (IIFE) para aislar la lógica y evitar la contaminación del ámbito global.
 */

const BodyTemplates = (function () {

  // Variables privadas, inaccesibles desde fuera del módulo
  const TEMPLATES = Object.freeze({
    configuration: Object.freeze({ kind: "seeded", initializer: null }),
    derived: Object.freeze({ kind: "derived", initializer: null }),
    imported: Object.freeze({ kind: "imported", initializer: null }),
    appendOnly: Object.freeze({ kind: "appendOnly", initializer: null }),
    seededTable: Object.freeze({ kind: "seededTable", initializer: null }),
    canvas: Object.freeze({ kind: "canvas", initializer: null })
  });

  /**
   * Obtiene la plantilla del cuerpo desde el diccionario interno.
   * @param {string} key - La clave de la plantilla.
   * @return {Object} La plantilla solicitada.
   */
  function getTemplate(key) {
    const template = TEMPLATES[key || "imported"];
    if (!template) throw new Error(`Plantilla de cuerpo no declarada: ${key}.`);
    return template;
  }

  /**
   * Aplica la inicialización de la plantilla si la hoja es recién creada.
   * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet - La hoja objetivo.
   * @param {Object} definition - La definición de la hoja desde el catálogo.
   * @param {Object} options - Opciones de construcción.
   * @return {GoogleAppsScript.Spreadsheet.Sheet} La hoja modificada.
   */
  function applyTemplate(sheet, definition, options) {
    const template = getTemplate(definition.bodyTemplate);
    if (template.initializer && options && options.created) {
      template.initializer(sheet);
    }
    return sheet;
  }

  // Revelamos únicamente el contrato público del módulo
  return Object.freeze({
    templates: TEMPLATES,
    getTemplate,
    applyTemplate
  });
})();