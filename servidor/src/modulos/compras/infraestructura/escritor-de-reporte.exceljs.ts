import ExcelJS from 'exceljs';
import type { CeldaDeReporte, ColumnaDeReporte, ReporteDeCompras } from '../aplicacion/dto/reporte.dto.js';
import type { EscritorDeReporteDeCompras } from '../aplicacion/puertos/reportes.js';

const ANCHOS = { texto: 28, fecha: 14, numero: 14, monto: 18 } as const;

/** Los números van como número, para que se puedan sumar en la hoja. */
const valorDe = (celda: CeldaDeReporte, { tipo }: ColumnaDeReporte) =>
  celda !== null && (tipo === 'numero' || tipo === 'monto') ? Number(celda) : celda;

function tabular(hoja: ExcelJS.Worksheet, { columnas, filas }: ReporteDeCompras): void {
  columnas.forEach(({ tipo }, indice) => {
    const columna = hoja.getColumn(indice + 1);
    columna.width = ANCHOS[tipo];
    if (tipo === 'monto') columna.numFmt = '#,##0.00';
    if (tipo === 'numero') columna.numFmt = '#,##0.####';
  });
  hoja.addRow(columnas.map(({ titulo }) => titulo)).font = { bold: true };
  for (const fila of filas) hoja.addRow(columnas.map((columna, i) => valorDe(fila[i] ?? null, columna)));
}

export class EscritorDeReporteDeComprasExceljs implements EscritorDeReporteDeCompras {
  async escribir(reporte: ReporteDeCompras, empresa: { nombre: string; nit: string | null }): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Reporte');
    const { titulo, periodo, notas } = reporte;
    const cuando = periodo.desde ? `Del ${periodo.desde} al ${periodo.hasta}` : `Al ${periodo.hasta}`;
    const empresaConNit = empresa.nit ? `${empresa.nombre} (NIT ${empresa.nit})` : empresa.nombre;
    [[empresaConNit], [titulo], [cuando], []].forEach((fila) => hoja.addRow(fila));
    tabular(hoja, reporte);
    [[], ...notas.map((nota) => [nota])].forEach((fila) => hoja.addRow(fila));
    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
