/** Plantillas declarativas del cuerpo de cada tipo de hoja. */

const SYSTEM_BODY_TEMPLATES = Object.freeze({
  configuration: Object.freeze({ kind: "seeded", initializer: buildConfigContent }),
  derived: Object.freeze({ kind: "derived", initializer: null }),
  imported: Object.freeze({ kind: "imported", initializer: null }),
  appendOnly: Object.freeze({ kind: "appendOnly", initializer: null })
});

const CONFIGURATION_FIELDS = Object.freeze([
  Object.freeze({ label: "Proveedor activo", value: provider => provider.label }),
  Object.freeze({ label: "URL base", value: provider => provider.defaultBaseUrl })
]);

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

function buildConfigContent(sheet) {
  if (sheet.getLastRow() <= 3) {
    const provider = getProvider();
    const headers = SYSTEM_HEADER_SCHEMAS.config;
    const rows = [headers].concat(CONFIGURATION_FIELDS.map(field => [field.label, field.value(provider)]));
    sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  }
  return sheet;
}
