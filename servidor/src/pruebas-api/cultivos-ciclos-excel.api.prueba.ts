import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS as RUTA,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let parcelas: string[];

const usuario = () => escenario.cuenta.propietario;
const fila = (codigo: string, parcela: string) => ({
  Código: codigo,
  Nombre: `Ciclo ${codigo}`,
  Localidad: 'SIE-1',
  Clase: 'Anual',
  Cultivo: 'Maíz',
  'Siembra planeada': '2026-05-01',
  Parcela: parcela,
  'Área sembrada': '0.2',
  'Unidad del área': 'manzana',
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioexcelciclos');
  parcelas = [];
  for (const codigo of ['XP-1', 'XP-2']) {
    await crearParcelaSembrable(escenario, { codigo, uso: 'cultivo_anual' });
    parcelas.push(codigo);
  }
});

describe('Excel de ciclos', () => {
  it('varias filas de un mismo código forman un ciclo con todas sus parcelas', async () => {
    const libro = await libroConFilas(usuario(), RUTA, [fila('XL-A', 'XP-1'), fila('XL-A', 'XP-2')]);

    const ensayo = await importarExcel(usuario(), RUTA, { contenido: libro, ensayo: true });
    const real = await importarExcel(usuario(), RUTA, { contenido: libro, ensayo: false });
    const lista = (await usuario().get(RUTA)).cuerpo as Array<{ id: string; codigo: string }>;
    const ciclo = await usuario().get(`${RUTA}/${lista.find((c) => c.codigo === 'XL-A')!.id}`);

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, filas: 2, errores: [] });
    expect(real.cuerpo).toMatchObject({ guardado: true, errores: [] });
    expect(ciclo.cuerpo.parcelas).toHaveLength(2);
  });

  it('lo exportado vuelve a entrar sin errores con otro código', async () => {
    const exportado = (await usuario().get(`${RUTA}/exportar`)).cuerpo as Buffer;
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado as unknown as ExcelJS.Buffer);
    const hoja = libro.worksheets[0]!;
    hoja.eachRow((registro, numero) => {
      if (numero > 1) registro.getCell(1).value = `RE-${registro.getCell(1).value}`;
    });
    const contenido = Buffer.from(await libro.xlsx.writeBuffer());

    const ensayo = await importarExcel(usuario(), RUTA, { contenido, ensayo: true });

    expect(ensayo.cuerpo).toMatchObject({ guardado: false, errores: [] });
    expect(ensayo.cuerpo.filas).toBeGreaterThanOrEqual(2);
  });
});
