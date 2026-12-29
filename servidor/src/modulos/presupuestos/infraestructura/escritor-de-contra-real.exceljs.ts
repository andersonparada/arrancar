import ExcelJS from 'exceljs';
import type { HojaDeContraReal, LibroDeContraReal } from '../aplicacion/exportacion/hoja-de-contra-real.js';
import type { EscritorDeContraReal } from '../aplicacion/puertos/exportacion.js';

/** Los montos van como número, para que se puedan sumar en la hoja. */
function tabular(hoja: ExcelJS.Worksheet, { columnas, filas }: HojaDeContraReal): void {
  columnas.forEach(({ ancho, tipo }, indice) => {
    hoja.getColumn(indice + 1).width = ancho;
    if (tipo === 'monto') hoja.getColumn(indice + 1).numFmt = '#,##0.00';
  });
  hoja.addRow(columnas.map(({ titulo }) => titulo)).font = { bold: true };
  for (const fila of filas) {
    hoja.addRow(
      columnas.map(({ tipo }, indice) => {
        const valor = fila[indice] ?? null;
        return valor !== null && tipo === 'monto' ? Number(valor) : valor;
      }),
    );
  }
}

export class EscritorDeContraRealExceljs implements EscritorDeContraReal {
  async escribir({ encabezado, hojas, notas }: LibroDeContraReal): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    hojas.forEach((datos, indice) => {
      const hoja = libro.addWorksheet(datos.nombre);
      if (indice === 0) [...encabezado, []].forEach((fila) => hoja.addRow(fila));
      tabular(hoja, datos);
      if (indice === 0) [[], ...notas.map((nota) => [nota])].forEach((fila) => hoja.addRow(fila));
    });
    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
