/** Tokens de formato y estilo compartidos por las hojas del . */
const STYLES = Object.freeze({
  header: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold" }),
  headers: Object.freeze({
    default: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold" }),
    config: Object.freeze({ background: "#38761d", foreground: "#ffffff", weight: "bold" }),
    data: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold" }),
    log: Object.freeze({ background: "#666666", foreground: "#ffffff", weight: "bold" })
  }),
  tabColors: Object.freeze({
    config: "#38761d",
    dashboard: "#1f4e78",
    sales: "#6aa84f",
    purchases: "#e69138",
    refunds: "#cc0000",
    expenses: "#f1c232",
    log: "#666666"
  }),
  dashboardTitle: Object.freeze({ background: "#1f4e78", foreground: "#ffffff", weight: "bold", size: 16 }),
  dashboardHeader: Object.freeze({ background: "#d9ead3", foreground: "#000000", weight: "bold" }),
  numberFormat: "#,##0.00",
  dateFormat: "dd/mm/yyyy",
  toastSeconds: 5
});

function applyHeaderStyle(range, styleKey) {
  const style = STYLES.headers[styleKey || "default"] || STYLES.header;
  return range
    .setBackground(style.background)
    .setFontColor(style.foreground)
    .setFontWeight(style.weight);
}
