import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../core/contratos/contabilidad.contratos.js';
import { USO_DE_ROLES } from '../dominio/uso-de-roles.js';
import { ARCHIVOS_SUGERIDOS, HOJA_DE_FIRMA } from './archivos.js';
import { ENLACES_SUGERIDOS, ROLES_SIN_ENLACE_SUGERIDO } from './enlaces.js';
import { NOMENCLATURA_SUGERIDA } from './nomenclatura.js';

const CARPETA = join(import.meta.dirname, '../../../../../docs/plantillas');
const TODOS = Object.values(ENLACES_SUGERIDOS).flat();

async function hojasDe(nombre: string): Promise<string[][][]> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.readFile(join(CARPETA, nombre));
  return libro.worksheets.map((hoja) => {
    const filas: string[][] = [];
    hoja.eachRow((fila) =>
      filas.push(Array.from({ length: hoja.columnCount }, (_, i) => String(fila.getCell(i + 1).value ?? ''))),
    );
    return filas;
  });
}

describe('la nomenclatura y los enlaces sugeridos', () => {
  it('cada rol del catálogo tiene su enlace o se deja sin él a propósito, nunca los dos', () => {
    const enlazados = new Set(TODOS.map(({ rol }) => rol));

    for (const rol of ROLES_DE_CUENTA) expect(enlazados.has(rol), rol).toBe(!(rol in ROLES_SIN_ENLACE_SUGERIDO));
    expect([...enlazados].filter((rol) => !ROLES_DE_CUENTA.includes(rol))).toEqual([]);
  });

  it('ningún rol que hace falta se deja sin enlace', () => {
    const faltantes = ROLES_DE_CUENTA.filter((rol) => USO_DE_ROLES[rol].haceFalta && rol in ROLES_SIN_ENLACE_SUGERIDO);

    expect(faltantes).toEqual([]);
  });

  it('el IVA de lo vendido sin factura tiene su cuenta de pasivo, para que la venta no quede sin partida', () => {
    const enlace = ENLACES_SUGERIDOS.principales.find(({ rol }) => rol === 'iva_pendiente_de_documentar');
    const cuenta = NOMENCLATURA_SUGERIDA.find((sugerida) => sugerida['Código'] === enlace?.cuenta);

    expect(cuenta).toMatchObject({
      Nombre: 'IVA pendiente de documentar',
      Naturaleza: 'Acreedora',
      'Es de detalle': 'Sí',
    });
  });

  it('cada enlace apunta a una cuenta de detalle de la nomenclatura, cuyos códigos no se repiten', () => {
    const codigos = NOMENCLATURA_SUGERIDA.map((cuenta) => cuenta['Código']);
    const deDetalle = new Set(
      NOMENCLATURA_SUGERIDA.filter((cuenta) => cuenta['Es de detalle'] === 'Sí').map((cuenta) => cuenta['Código']),
    );

    expect(new Set(codigos).size).toBe(codigos.length);
    expect(TODOS.filter(({ cuenta }) => !deDetalle.has(cuenta))).toEqual([]);
  });

  it('los Excel de docs/plantillas son los que salen de los datos (npm run plantillas:contables)', async () => {
    for (const { nombre, filas } of ARCHIVOS_SUGERIDOS) {
      const [datos, firma] = await hojasDe(nombre);
      expect(datos, nombre).toEqual(filas);
      expect(firma!.flat(), nombre).toEqual(HOJA_DE_FIRMA);
    }
  });
});
