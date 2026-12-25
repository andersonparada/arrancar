/**
 * Escribe en `docs/plantillas/` la nomenclatura y los enlaces sugeridos desde los datos de
 * `modulos/contabilidad/sugeridos`. Se corre al cambiar esos datos: `npm run plantillas:contables -w servidor`.
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import {
  ARCHIVOS_SUGERIDOS,
  HOJA_DE_FIRMA,
  type ArchivoSugerido,
} from '../src/modulos/contabilidad/sugeridos/archivos.js';

const CARPETA = join(import.meta.dirname, '../../docs/plantillas');

async function escribir({ nombre, hoja, filas }: ArchivoSugerido): Promise<void> {
  const libro = new ExcelJS.Workbook();
  const datos = libro.addWorksheet(hoja, { views: [{ state: 'frozen', ySplit: 1 }] });
  datos.addRows(filas);
  datos.getRow(1).font = { bold: true };
  datos.columns.forEach((columna) => Object.assign(columna, { width: 28, numFmt: '@' }));
  const firma = libro.addWorksheet('Firma del contador');
  firma.getColumn(1).width = 90;
  firma.getColumn(1).alignment = { wrapText: true, vertical: 'top' };
  firma.addRows(HOJA_DE_FIRMA.map((linea) => [linea]));
  await libro.xlsx.writeFile(join(CARPETA, nombre));
}

await mkdir(CARPETA, { recursive: true });
for (const archivo of ARCHIVOS_SUGERIDOS) await escribir(archivo);
