/** El Excel de los cinco reportes: dice lo mismo que la pantalla, trae todo el rango y pide su propio permiso. */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  RUTA_DE_ESTADOS as REPORTES,
  prepararEscenarioDeEstados,
  type EscenarioDeEstados,
} from './soporte/escenario-de-estados-api.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeEstados;
const RANGO = 'desde=2026-01-01&hasta=2026-12-31';
const CONSULTAS = [
  `diario/exportar?${RANGO}`,
  `mayor/exportar?${RANGO}`,
  'balance-de-comprobacion/exportar?hasta=2026-12-31',
  'balance-general/exportar?corte=2026-12-31',
  `estado-de-resultados/exportar?${RANGO}`,
];

beforeAll(async () => {
  escenario = await prepararEscenarioDeEstados(entorno, 'excelcontable');
});

const pedir = async (ruta: string) => {
  const respuesta = await escenario.cuenta.propietario.get(`${REPORTES}/${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

/** Las filas de la primera hoja, cada una como lista de valores desde la columna A. */
async function excel(ruta: string): Promise<unknown[][]> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load((await pedir(ruta)) as unknown as ExcelJS.Buffer);
  const filas: unknown[][] = [];
  libro.worksheets[0]!.eachRow((fila) => filas.push((fila.values as unknown[]).slice(1)));
  return filas;
}

const filaCon = (filas: unknown[][], texto: string) => filas.find((fila) => fila.includes(texto))!;

describe('el Excel de los reportes', () => {
  it('el Diario trae todo el rango aunque la pantalla vaya por páginas, con los montos como número', async () => {
    const pagina = await pedir(`diario?${RANGO}&limite=2`);
    const filas = await excel(`diario/exportar?${RANGO}&limite=2`);

    expect(filas[1]).toEqual(['NIT', expect.any(String)]);
    expect(filaCon(filas, 'Período')).toEqual(['Período', 'Del 01/01/2026 al 31/12/2026']);
    const lineas = filas.filter((fila) => fila[0] instanceof Date);
    expect(lineas).toHaveLength(pagina.total * 2);
    const total = filaCon(filas, 'Totales sin las anuladas');
    expect(total.slice(-2)).toEqual([Number(pagina.debe), Number(pagina.haber)]);
    expect(lineas.reduce((suma, fila) => suma + (fila[10] as number), 0)).toBe(Number(pagina.debe));
    expect(filaCon(filas, 'Copia para trabajar. No reemplaza el libro autorizado.')).toBeDefined();
  });

  it('el Mayor lleva saldo inicial y saldo corrido, y cada cuenta cierra con lo de la pantalla', async () => {
    const mayor = await pedir(`mayor?${RANGO}`);
    const filas = await excel(`mayor/exportar?${RANGO}`);

    expect(filas.filter((fila) => fila.includes('Saldo inicial'))).toHaveLength(mayor.total);
    const finales = filas.filter((fila) => fila.includes('Totales y saldo final'));
    expect(finales.map((fila) => [fila[0], fila[11]])).toEqual(
      mayor.cuentas.map((c: { codigo: string; saldoFinal: string }) => [c.codigo, Number(c.saldoFinal)]),
    );
  });

  it('el balance de saldos tiene los totales de la pantalla', async () => {
    const balance = await pedir('balance-de-comprobacion?hasta=2026-12-31');
    const total = filaCon(
      await excel('balance-de-comprobacion/exportar?hasta=2026-12-31'),
      'Totales (cuentas de detalle)',
    );

    expect(total.slice(5, 7)).toEqual([Number(balance.totales.debe), Number(balance.totales.haber)]);
    expect(total[7]).toBe(Number(balance.totales.saldoFinal.deudor));
  });

  it('el balance general y el estado de resultados dicen lo mismo que la pantalla', async () => {
    const general = await excel('balance-general/exportar?corte=2026-12-31');
    const resultados = await pedir(`estado-de-resultados?${RANGO}`);
    const filas = await excel(`estado-de-resultados/exportar?${RANGO}`);

    expect(filaCon(general, 'TOTAL ACTIVO').slice(1)).toEqual([144000, 0]);
    const utilidades = resultados.renglones.filter((r: { nombre: string }) => r.nombre.startsWith('UTILIDAD'));
    expect(utilidades).toHaveLength(4);
    for (const utilidad of utilidades) expect(filaCon(filas, utilidad.nombre)[1]).toBe(Number(utilidad.actual));
  });
});

describe('el Excel dice con qué filtros salió', () => {
  const filtrosDe = async (ruta: string) => (await excel(ruta)).find((fila) => fila[0] === 'Filtros')?.[1];

  it('el tipo del Diario, la cuenta o los códigos del Mayor y el nivel del balance', async () => {
    const [cuenta] = (await pedir(`mayor?${RANGO}`)).cuentas;

    expect(await filtrosDe(`diario/exportar?${RANGO}&tipo=diario`)).toBe('Tipo: Diario');
    expect(await filtrosDe(`mayor/exportar?${RANGO}&cuentaId=${cuenta.cuentaId}`)).toBe(
      `Cuenta: ${cuenta.codigo} · ${cuenta.nombre}`,
    );
    expect(await filtrosDe(`mayor/exportar?${RANGO}&codigoDesde=1`)).toBe('Cuentas 1 a última');
    expect(await filtrosDe('balance-de-comprobacion/exportar?hasta=2026-12-31&nivel=1')).toBe('Hasta el nivel 1');
    expect(await filtrosDe(`diario/exportar?${RANGO}`)).toBeUndefined();
  });
});

describe('quién puede exportar', () => {
  it('ver no da derecho a llevárselo, ni exportar sin ver', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Mira',
      apellidos: 'Lectura',
      permisos: ['contabilidad.reportes.ver'],
    });
    const soloExportar = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Baja',
      apellidos: 'Excel',
      permisos: ['contabilidad.reportes.exportar'],
    });

    for (const ruta of CONSULTAS) {
      expect((await soloVer.get(`${REPORTES}/${ruta}`)).estado, ruta).toBe(403);
    }
    expect((await soloExportar.get(`${REPORTES}/${CONSULTAS[0]}`)).estado).toBe(403);
  });
});
