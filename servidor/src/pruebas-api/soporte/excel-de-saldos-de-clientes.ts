import ExcelJS from 'exceljs';
import type { ClienteApi } from './cliente-api.js';
import { RUTA_DE_SALDOS_DE_CLIENTES as RUTA } from './escenario-de-saldos-de-clientes.js';

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Una fila de la plantilla, por título de columna. */
export type FilaDeExcel = Record<string, string | number>;

/** La plantilla de saldos iniciales de clientes llena con esas filas. */
export async function plantillaDeSaldosLlena(quien: ClienteApi, filas: FilaDeExcel[]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const plantilla = (await quien.get(`${RUTA}/plantilla`)).cuerpo as Buffer;
  await libro.xlsx.load(plantilla as unknown as ExcelJS.Buffer);
  const hoja = libro.worksheets[0]!;
  hoja.getRow(1).eachCell((celda, columna) => {
    const titulo = String(celda.value).replace(' *', '');
    filas.forEach((fila, indice) => {
      if (fila[titulo] !== undefined) hoja.getRow(indice + 2).getCell(columna).value = fila[titulo];
    });
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

export const importarSaldos = (quien: ClienteApi, contenido: Buffer, ensayo = false) =>
  quien.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'saldos.xlsx',
    tipoMime: TIPO_EXCEL,
    contenido,
  });
