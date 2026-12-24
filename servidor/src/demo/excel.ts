/** Un libro de Excel de una hoja, con los encabezados en la primera fila, como el que se sube en la pantalla. */
import ExcelJS from 'exceljs';

export type Celda = string | number;

export async function libroDeExcel(encabezados: readonly string[], filas: readonly Celda[][]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Datos');
  hoja.addRow([...encabezados]);
  for (const fila of filas) hoja.addRow([...fila]);
  return Buffer.from(await libro.xlsx.writeBuffer());
}
