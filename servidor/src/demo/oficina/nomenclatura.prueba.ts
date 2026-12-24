import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { libroDeCuentas, NOMENCLATURA } from './nomenclatura.js';

/** El código de las cuentas que el libro marca como corrientes. */
async function corrientesDelLibro(): Promise<string[]> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load((await libroDeCuentas()) as unknown as ExcelJS.Buffer);
  const [encabezados, ...filas] = libro.worksheets[0]!.getSheetValues().filter(Boolean) as string[][];
  const columna = (nombre: string): number => encabezados!.indexOf(nombre);
  return filas.filter((fila) => fila[columna('Corriente')] === 'Sí').map((fila) => fila[columna('Código')]!);
}

describe('la nomenclatura de la oficina', () => {
  it('marca como corrientes las cuentas de detalle del activo y del pasivo corriente, y ninguna otra', async () => {
    const esperadas = NOMENCLATURA.filter(({ codigo, rubro }) => rubro !== null && /^[12]\.1\./.test(codigo));
    const corrientes = await corrientesDelLibro();
    expect(corrientes).toEqual(esperadas.map(({ codigo }) => codigo));
    expect(corrientes).toEqual(expect.arrayContaining(['1.1.01.01', '2.1.01.01', '2.1.03.06']));
    expect(corrientes).not.toContain('1.2.01.01');
  });
});
