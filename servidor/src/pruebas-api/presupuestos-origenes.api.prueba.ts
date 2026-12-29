import { beforeAll, describe, expect, it } from 'vitest';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { publicarModulo } from './soporte/publicar-permisos.js';

const RUBROS = '/api/presupuestos/rubros';
const CUENTAS = '/api/contabilidad/cuentas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;
const ids = { resultados: '', grupo: '', caja: '', concepto: '' };
let orden = 0;

async function crear(ruta: string, datos: Record<string, unknown>): Promise<string> {
  const creado = await cuenta.propietario.post(ruta, datos);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

const cuentaContable = (codigo: string, datos: Record<string, unknown>) =>
  crear(CUENTAS, { codigo, nombre: `Cuenta ${codigo}`, naturaleza: 'deudora', esDeDetalle: false, ...datos });

async function nomenclatura(): Promise<void> {
  const inicio = { fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' };
  expect((await cuenta.propietario.put('/api/contabilidad/inicio', inicio)).estado).toBeLessThan(300);
  await cuentaContable('1', { tipo: 'balance' });
  await cuentaContable('1.1', { tipo: 'balance' });
  await cuentaContable('2', { tipo: 'resultados' });
  ids.grupo = await cuentaContable('2.1', { tipo: 'resultados' });
  const detalle = { esDeDetalle: true, claseDeFlujo: 'operacion' };
  ids.caja = await cuentaContable('1.1.01', { ...detalle, tipo: 'balance', rubro: 'otros_activos' });
  ids.resultados = await cuentaContable('2.1.01', {
    ...detalle,
    tipo: 'resultados',
    rubro: 'gastos_de_administracion',
  });
}

beforeAll(async () => {
  publicarModulo('presupuestos');
  const modulos = ['presupuestos', 'terceros', 'contabilidad', 'libro-de-compras'];
  cuenta = await empresaConInicio(entorno, { nombre: 'Origenes', usuario: 'duenoorigenes', modulos });
  otra = await darDeAltaCuenta(entorno, { nombre: 'Sin libros', usuario: 'sinlibros', modulos: ['presupuestos'] });
  await nomenclatura();
  ids.concepto = await crear('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Combustible propio', tipoPorOmision: 'bien', esProductoAgropecuario: false },
    ...{ esActivoFijo: false, activo: true },
  });
});

const rubro = (mide: string, de: CuentaDePrueba = cuenta) =>
  de.propietario.post(RUBROS, { nombre: `Rubro ${++orden}`, orden, mide }).then((r) => r.cuerpo.id as string);

const ligar = (rubroId: string, origenes: Record<string, unknown>) =>
  cuenta.propietario.put(`${RUBROS}/${rubroId}/origenes`, origenes);

describe('las cuentas y conceptos de un rubro', () => {
  it('solo ofrece cuentas de resultados de detalle', async () => {
    const disponibles = (await cuenta.propietario.get(`${RUBROS}/origenes-disponibles`)).cuerpo;

    expect(disponibles.cuentas.map((c: { id: string }) => c.id)).toContain(ids.resultados);
    expect(disponibles.cuentas.map((c: { id: string }) => c.id)).not.toContain(ids.caja);
    expect(disponibles.cuentas.map((c: { id: string }) => c.id)).not.toContain(ids.grupo);
    expect(disponibles.conceptos.map((c: { id: string }) => c.id)).toContain(ids.concepto);
  });

  it('rechaza una cuenta de balance y un rubro que no admite la clase', async () => {
    const balance = await ligar(await rubro('gasto'), { cuentaIds: [ids.caja] });
    const soloDinero = await ligar(await rubro('solo_dinero'), { conceptoIds: [ids.concepto] });

    expect([balance.estado, soloDinero.estado]).toEqual([400, 400]);
    expect(balance.cuerpo.error.codigo).toBe('origen_de_rubro_invalido');
  });

  it('una cuenta no cae en dos rubros y el concepto sí, si miden cosas distintas', async () => {
    const primero = await rubro('gasto');
    const todo = { cuentaIds: [ids.resultados], conceptoIds: [ids.concepto] };

    expect((await ligar(primero, todo)).estado).toBe(200);
    const segundo = await rubro('gasto');
    expect((await ligar(segundo, { cuentaIds: [ids.resultados] })).estado).toBe(409);
    expect((await ligar(segundo, { conceptoIds: [ids.concepto] })).estado).toBe(409);
    expect((await ligar(await rubro('compra'), { conceptoIds: [ids.concepto] })).estado).toBe(200);
    expect((await cuenta.propietario.get(`${RUBROS}/${primero}/origenes`)).cuerpo.cuentas).toHaveLength(1);
  });

  it('con orígenes ligados no cambia lo que mide ni se elimina la cuenta', async () => {
    const lista = (await cuenta.propietario.get(RUBROS)).cuerpo as { id: string; mide: string }[];
    const ligado = lista.find((r) => r.mide === 'compra')!;

    const cambio = await cuenta.propietario.put(`${RUBROS}/${ligado.id}`, { ...ligado, mide: 'inversion' });
    const baja = await cuenta.propietario.delete(`${CUENTAS}/${ids.resultados}`);

    expect([cambio.estado, baja.estado]).toEqual([409, 409]);
    expect(cambio.cuerpo.error.mensaje).toContain('cuentas o conceptos ligados');
    expect(baja.cuerpo.error.mensaje).toContain('origen de un rubro');
  });

  it('sin Contabilidad ni Libro de compras no hay nada que elegir', async () => {
    const id = await rubro('gasto', otra);
    const disponibles = await otra.propietario.get(`${RUBROS}/origenes-disponibles`);
    const conAjena = await otra.propietario.put(`${RUBROS}/${id}/origenes`, { cuentaIds: [ids.resultados] });

    expect(disponibles.cuerpo).toEqual({ cuentas: [], conceptos: [] });
    expect(conAjena.cuerpo.error.mensaje).toContain('no está disponible');
  });

  it('otra empresa no ve los rubros ni sus orígenes', async () => {
    const id = await rubro('gasto');

    expect((await otra.propietario.get(`${RUBROS}/${id}/origenes`)).estado).toBe(404);
  });
});
