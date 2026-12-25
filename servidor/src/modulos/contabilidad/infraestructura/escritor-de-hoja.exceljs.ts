import ExcelJS from 'exceljs';
import type { CeldaDeHoja, HojaDeReporte, TipoDeColumna } from '../aplicacion/exportacion/hoja-de-reporte.js';
import type { EscritorDeHoja } from '../aplicacion/puertos/puertos-de-exportacion.js';

const LARGO_DE_NOMBRE_DE_HOJA = 31;
const FORMATOS: Partial<Record<TipoDeColumna, string>> = { fecha: 'dd/mm/yyyy', monto: '#,##0.00', entero: '0' };
const ANCHOS: Record<TipoDeColumna, number> = { texto: 30, fecha: 13, monto: 17, entero: 11 };

const fechaDeExcel = (fecha: string): Date => new Date(`${fecha}T00:00:00.000Z`);

/** Los montos van como número y las fechas como fecha, para que se puedan sumar y ordenar. */
function valorDe(tipo: TipoDeColumna, valor: CeldaDeHoja): ExcelJS.CellValue {
  if (valor === null || valor === '') return null;
  if (tipo === 'fecha') return fechaDeExcel(String(valor));
  return tipo === 'texto' ? valor : Number(valor);
}

function encabezar(hoja: ExcelJS.Worksheet, datos: HojaDeReporte): void {
  hoja.addRow([datos.empresa]).font = { bold: true, size: 14 };
  hoja.addRow(['NIT', datos.nit ?? 'Sin NIT']);
  hoja.addRow(['Reporte', datos.reporte]);
  hoja.addRow(['Período', datos.periodo]);
  if (datos.filtros.length > 0) hoja.addRow(['Filtros', datos.filtros.join('; ')]);
  hoja.addRow(['Generado el', fechaDeExcel(datos.generado)]).getCell(2).numFmt = 'dd/mm/yyyy';
  hoja.addRow([]);
}

function tabular(hoja: ExcelJS.Worksheet, { columnas, filas }: HojaDeReporte): void {
  columnas.forEach(({ tipo }, indice) => (hoja.getColumn(indice + 1).width = ANCHOS[tipo]));
  hoja.addRow(columnas.map(({ titulo }) => titulo)).font = { bold: true };
  for (const { celdas, destacada } of filas) {
    const fila = hoja.addRow(columnas.map(({ tipo }, indice) => valorDe(tipo, celdas[indice] ?? null)));
    if (destacada) fila.font = { bold: true };
    columnas.forEach(({ tipo }, indice) => {
      const formato = FORMATOS[tipo];
      if (formato) fila.getCell(indice + 1).numFmt = formato;
    });
  }
}

/** Un reporte contable en Excel: arriba la empresa y el período, la tabla y al pie las notas. */
export class EscritorDeHojaExceljs implements EscritorDeHoja {
  async escribir(datos: HojaDeReporte): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet(datos.reporte.slice(0, LARGO_DE_NOMBRE_DE_HOJA));
    encabezar(hoja, datos);
    tabular(hoja, datos);
    hoja.addRow([]);
    for (const nota of datos.notas) hoja.addRow([nota]);
    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
