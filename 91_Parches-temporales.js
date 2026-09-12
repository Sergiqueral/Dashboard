// Error en columna K de Gastos fijos con formula desplazada +3 en lugar de +2 (reparado en main)
function parchearFormulasGastosFijos() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Gastos Fijos");

    if (!sheet) {
        console.error("No se encontró la hoja Gastos Fijos.");
        return;
    }

    const lastRow = Math.max(sheet.getLastRow(), 2);

    // Recorremos desde la fila 2 hasta la última fila de la tabla
    for (let fila = 2; fila <= lastRow; fila++) {
        // Inyectamos la fórmula correcta en la columna K (índice 11)
        const formula = `=H${fila}*(1+I${fila}-J${fila})`;
        sheet.getRange(fila, 11).setFormula(formula);
    }

    SpreadsheetApp.getUi().alert("Fórmulas de la columna K reparadas con éxito.");
}

// Fijar las columnas A y B de gastos fijos y ingresos recurrentes (implementado en main)
function parchearColumnasInmovilizadas() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // Los nombres exactos de tus hojas según el catálogo
    const hojas = ["Gastos Fijos", "Ingresos Recurrentes"];

    hojas.forEach(nombreHoja => {
        const sheet = ss.getSheetByName(nombreHoja);
        if (sheet) {
            // Congela las 2 primeras columnas (A y B)
            sheet.setFrozenColumns(2);
        } else {
            console.warn("No se encontró la hoja: " + nombreHoja);
        }
    });

    SpreadsheetApp.getUi().alert("Columnas A y B inmovilizadas con éxito en Gastos e Ingresos Recurrentes.");
}