import ExcelJS from 'exceljs';
import type { EscritorDeReporteEnExcel } from '../aplicacion/reportes/exportar-reporte.js';
import type { ColumnaDeReporte, FilaDeReporte, ReporteDto } from '../aplicacion/reportes/reporte.js';

const ANCHO_DE_COLUMNA = 22;
const LARGO_DE_NOMBRE_DE_HOJA = 31;
const COLUMNA_DEL_GRUPO = 'Grupo';

/** Una celda de Excel: los montos y cantidades se escriben como número; lo demás, como viene. */
function valorDe(columna: ColumnaDeReporte, valor: string | number | null | undefined): ExcelJS.CellValue {
  if (valor === null || valor === undefined || valor === '') return null;
  const esNumerica = columna.tipo === 'cantidad' || columna.tipo === 'costo' || columna.tipo === 'dinero';
  return esNumerica ? Number(valor) : valor;
}

const filaDeExcel = (columnas: readonly ColumnaDeReporte[], fila: FilaDeReporte): ExcelJS.CellValue[] => [
  fila.grupo,
  ...columnas.map((columna) => valorDe(columna, fila.celdas[columna.clave])),
];

function formatearColumnas(hoja: ExcelJS.Worksheet, columnas: readonly ColumnaDeReporte[], primeraFila: number) {
  columnas.forEach((columna, indice) => {
    const formato = { cantidad: '#,##0.0000', costo: '#,##0.000000', dinero: '#,##0.00' }[columna.tipo as string];
    const celdas = hoja.getColumn(indice + 2);
    celdas.width = ANCHO_DE_COLUMNA;
    if (formato) celdas.eachCell((celda, fila) => fila >= primeraFila && (celda.numFmt = formato));
  });
  hoja.getColumn(1).width = ANCHO_DE_COLUMNA;
}

/** Un reporte en Excel: el título y el encabezado arriba, la tabla con sus totales en negrita, los avisos y las firmas. */
export class EscritorDeReporteExceljs implements EscritorDeReporteEnExcel {
  async escribir(reporte: ReporteDto): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet(reporte.titulo.slice(0, LARGO_DE_NOMBRE_DE_HOJA));
    hoja.addRow([reporte.titulo]).font = { bold: true, size: 14 };
    for (const linea of reporte.encabezado) hoja.addRow([linea.etiqueta, linea.valor]);
    hoja.addRow([]);
    const primeraFila = hoja.rowCount + 2;
    hoja.addRow([COLUMNA_DEL_GRUPO, ...reporte.columnas.map((columna) => columna.titulo)]).font = { bold: true };
    for (const fila of reporte.filas) {
      const agregada = hoja.addRow(filaDeExcel(reporte.columnas, fila));
      if (fila.esTotal) agregada.font = { bold: true };
    }
    formatearColumnas(hoja, reporte.columnas, primeraFila);
    this.pie(hoja, reporte);
    return Buffer.from(await libro.xlsx.writeBuffer());
  }

  private pie(hoja: ExcelJS.Worksheet, reporte: ReporteDto): void {
    if (reporte.avisos.length > 0) hoja.addRow([]);
    for (const aviso of reporte.avisos) hoja.addRow(['Nota', aviso]);
    for (const firma of reporte.firmas) {
      hoja.addRow([]);
      hoja.addRow([firma, '______________________________']);
    }
  }
}
