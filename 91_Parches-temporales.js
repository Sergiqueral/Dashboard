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