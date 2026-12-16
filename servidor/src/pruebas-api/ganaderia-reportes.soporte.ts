import ExcelJS from 'exceljs';
import { expect } from 'vitest';
import type { CuentaDePrueba } from './soporte/escenarios.js';

export const RUTA_DE_REPORTES = '/api/ganaderia/reportes';

let n = 0;

/** Da de alta un animal en la finca (vaca propia de 2026-01-10 por omisión) y devuelve su id. */
export async function nuevoAnimalDeReporte(
  cuenta: CuentaDePrueba,
  localidadId: string,
  cambios: Record<string, unknown> = {},
): Promise<string> {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `REP-${cuenta.empresaId.slice(0, 4)}-${++n}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-01-10',
    localidadId,
    ...cambios,
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
}

/** Las filas de la primera hoja de un Excel exportado, como texto, con sus encabezados. */
export async function filasDelExcel(contenido: Buffer): Promise<{ encabezados: string[]; filas: string[][] }> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0]!;
  const filas: string[][] = [];
  hoja.eachRow((fila) => filas.push((fila.values as unknown[]).slice(1).map((valor) => String(valor ?? ''))));
  return { encabezados: filas[0] ?? [], filas: filas.slice(1) };
}
