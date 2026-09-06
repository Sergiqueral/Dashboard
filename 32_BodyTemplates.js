/** Plantillas declarativas del cuerpo de cada tipo de hoja. */

const SYSTEM_BODY_TEMPLATES = Object.freeze({
  configuration: Object.freeze({ kind: "seeded", initializer: null }),
  derived: Object.freeze({ kind: "derived", initializer: null }),
  imported: Object.freeze({ kind: "imported", initializer: null }),
  appendOnly: Object.freeze({ kind: "appendOnly", initializer: null }),
  seededTable: Object.freeze({ kind: "seededTable", initializer: null }),
  canvas: Object.freeze({ kind: "canvas", initializer: null })
});

function getBodyTemplate(key) {
  const template = SYSTEM_BODY_TEMPLATES[key || "imported"];
  if (!template) throw new Error(`Plantilla de cuerpo no declarada: ${key}.`);
  return template;
}

function applyBodyTemplate(sheet, definition, options) {
  const template = getBodyTemplate(definition.bodyTemplate);
  if (template.initializer && options && options.created) template.initializer(sheet);
  return sheet;
}

