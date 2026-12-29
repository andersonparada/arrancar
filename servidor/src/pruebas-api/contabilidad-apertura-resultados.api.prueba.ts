/**
 * CA-2 contra PostgreSQL: el aviso de la apertura sale de las ventas, los gastos y la cuenta «Resultado del ejercicio»
 * que traen las partidas de apertura no anuladas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { RUTA_DE_INICIO } from './soporte/escenario-de-apertura-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PARTIDAS,
  cuerpoDePartida,
  empresaConCuentas,
  type EmpresaConCuentas,
} from './soporte/escenario-de-partidas-api.js';

const entorno = usarEntornoApi();
let empresa: EmpresaConCuentas;
const propietario = () => empresa.cuenta.propietario;
let ventas: string;
let gastos: string;
let resultado: string;

async function crearCuenta(cambios: Record<string, unknown>): Promise<string> {
  const creada = await propietario().post('/api/contabilidad/cuentas', { esDeDetalle: true, ...cambios });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

beforeAll(async () => {
  empresa = await empresaConCuentas(entorno, 'aperturaresultados');
  const deResultados = { tipo: 'resultados', claseDeFlujo: 'operacion' };
  await crearCuenta({
    codigo: '4',
    nombre: 'Resultados',
    naturaleza: 'acreedora',
    tipo: 'resultados',
    esDeDetalle: false,
  });
  ventas = await crearCuenta({
    ...deResultados,
    codigo: '4.1',
    nombre: 'Ventas',
    naturaleza: 'acreedora',
    rubro: 'ingresos_ordinarios',
  });
  gastos = await crearCuenta({
    ...deResultados,
    codigo: '4.2',
    nombre: 'Gastos',
    naturaleza: 'deudora',
    rubro: 'gastos_de_administracion',
  });
  resultado = await crearCuenta({
    codigo: '1.3',
    nombre: 'Resultado del ejercicio',
    naturaleza: 'acreedora',
    tipo: 'balance',
    rubro: 'resultado_del_ejercicio',
    claseDeFlujo: 'operacion',
  });
});

async function avisoAl(fecha: string): Promise<string | null> {
  const vista = await propietario().get(`${RUTA_DE_INICIO}/vista-previa-de-aperturas?fecha=${fecha}`);
  expect(vista.estado, JSON.stringify(vista.cuerpo)).toBe(200);
  return vista.cuerpo.avisoDeResultados as string | null;
}

/** La partida de apertura del contador, contabilizada, con las líneas dadas como `[cuenta, debe, haber]`. */
async function apertura(lineas: [string, string, string][]): Promise<string> {
  const creada = await propietario().post(
    RUTA_DE_PARTIDAS,
    cuerpoDePartida(empresa, {
      tipo: 'apertura',
      fecha: '2026-01-01',
      lineas: lineas.map(([cuentaId, debe, haber]) => ({ cuentaId, debe, haber })),
    }),
  );
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const hecha = await propietario().post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
  return creada.cuerpo.id as string;
}

async function anular(id: string): Promise<void> {
  const anulada = await propietario().post(`${RUTA_DE_PARTIDAS}/${id}/anular`, { motivo: 'Otra prueba' });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
}

describe('el aviso de la apertura según lo que trae', () => {
  it('con ventas y gastos: a mitad de año no avisa y el 1 de enero dice que son del año anterior', async () => {
    expect(await avisoAl('2026-03-01')).toContain('no trae ventas ni gastos');

    const id = await apertura([
      [empresa.caja, '20.00', '0'],
      [gastos, '30.00', '0'],
      [ventas, '0', '50.00'],
    ]);

    expect(await avisoAl('2026-03-01')).toBeNull();
    expect(await avisoAl('2026-01-01')).toContain('son del año anterior');
    await anular(id);
    expect(await avisoAl('2026-03-01')).toContain('no trae ventas ni gastos');
  });

  it('con la ganancia ya neta en «Resultado del ejercicio», avisa que viene en una sola cifra; el 1 de enero, que se acumule', async () => {
    await apertura([
      [empresa.caja, '15.00', '0'],
      [resultado, '0', '15.00'],
    ]);

    expect(await avisoAl('2026-03-01')).toContain('en una sola cifra');
    expect(await avisoAl('2026-01-01')).toContain('esa ganancia es del año anterior');
  });
});
