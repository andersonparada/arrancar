/**
 * La casilla de la compra posterior con saldos iniciales cargados de verdad (INV-5d, pruebas 41 y 42): se ofrece si la
 * empresa tiene uno vigente, lo vea o no el usuario, y el plazo sale de la clave. Con la base real y por la API.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurarClave } from './soporte/escenario-de-causa-del-descarte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import {
  porRecibir,
  prepararRecepciones,
  registrarDocumento,
  RUTA_POR_RECIBIR,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import {
  cargarSaldoInicial,
  datosDeSaldoInicial,
  METODO,
  SALDOS_DE_INVENTARIO,
} from './soporte/escenario-de-saldos-de-inventario.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const SIN_SALDOS = 'no tiene saldos iniciales';
const FUERA_DE_PLAZO = 'Confirme que ya estaba en el saldo inicial';
const MESES = 'inventarios.recepciones.meses_para_preguntar_saldo_inicial';
let e: EscenarioDeRecepciones;
let bodeguero: ClienteApi;
let bodegaAjena: string;

/** Una compra posterior al inicio, emitida y recibida ese día; devuelve su línea. */
async function compra(fecha: string): Promise<string> {
  const documento = await registrarDocumento(e, { fechaEmision: fecha, fechaRecepcion: fecha });
  return documento.lineaIds[0]!;
}

const preguntaDe = async (lineaId: string, cliente?: ClienteApi) => {
  const escenario = cliente ? { ...e, cuenta: { ...e.cuenta, propietario: cliente } } : e;
  return (await porRecibir(escenario)).find((linea) => linea.lineaId === lineaId)!.preguntaDeCausa as string;
};

async function descartarContada(lineaId: string, cliente = e.cuenta.propietario): Promise<string> {
  const cuerpo = { motivo: 'Prueba', causa: 'saldos_iniciales' };
  const respuesta = await cliente.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo.avisos as string[]).join(' ');
}

const cargarEnLaBodegaAjena = () =>
  cargarSaldoInicial(
    e.cuenta.propietario,
    datosDeSaldoInicial({ articuloId: e.articuloId, bodegaId: bodegaAjena }, '10', '20.00'),
  );

const meses = (nivel: 'cuenta' | 'empresa', valor: number) =>
  configurarClave(entorno, e.cuenta.empresaId, { clave: MESES, nivel, valor });

async function crearBodeguero(): Promise<ClienteApi> {
  const permisos = [
    ...['inventarios.recepciones.ver', 'inventarios.recepciones.descartar'],
    ...['inventarios.saldos-iniciales.ver', 'inventarios.costos.ver'],
  ];
  const cliente = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Bodeguero',
    apellidos: 'Uno',
    permisos,
  });
  const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const asignado = await e.cuenta.propietario.put(`/api/inventarios/bodegas/accesos/${id}`, {
    bodegaIds: [e.bodegaId],
  });
  expect(asignado.estado).toBe(200);
  return cliente;
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'porrecibirsaldos');
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  expect((await e.cuenta.propietario.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
  bodegaAjena = await crearBodega(e.cuenta.propietario);
  bodeguero = await crearBodeguero();
});

describe('saldos iniciales de la empresa', () => {
  it('sin ninguno, o con el único anulado, no se ofrece y por la API se acepta con aviso', async () => {
    const primera = await compra('2026-02-01');
    expect(await preguntaDe(primera)).toBe('no_se_ofrece');
    expect(await descartarContada(primera)).toContain(SIN_SALDOS);

    const saldo = await cargarEnLaBodegaAjena();
    const anulado = await e.cuenta.propietario.delete(`${SALDOS_DE_INVENTARIO}/${saldo.id}`);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
    const segunda = await compra('2026-02-02');

    expect(await preguntaDe(segunda)).toBe('no_se_ofrece');
    expect(await descartarContada(segunda)).toContain(SIN_SALDOS);
  });

  it('en una bodega que el usuario no ve, la respuesta es la misma que para quien la ve', async () => {
    await cargarEnLaBodegaAjena();
    const lineaId = await compra('2026-02-03');

    expect((await bodeguero.get(SALDOS_DE_INVENTARIO)).cuerpo.saldos).toEqual([]);
    expect(await preguntaDe(lineaId)).toBe('opcional');
    expect(await preguntaDe(lineaId, bodeguero)).toBe('opcional');
    expect(await descartarContada(lineaId, bodeguero)).not.toContain(SIN_SALDOS);
  });
});

describe('el plazo de la compra posterior', () => {
  it('con tres meses desde el inicio, el último día entra y el siguiente avisa', async () => {
    const dentro = await compra('2026-04-01');
    const fuera = await compra('2026-04-02');

    expect(await preguntaDe(dentro)).toBe('opcional');
    expect(await preguntaDe(fuera)).toBe('opcional_fuera_de_plazo');
    expect(await descartarContada(dentro)).not.toContain(FUERA_DE_PLAZO);
    expect(await descartarContada(fuera)).toContain(FUERA_DE_PLAZO);
  });

  it('la clave en la cuenta y en la empresa: gana la de la empresa, y con 0 toda compra queda fuera', async () => {
    const lineaId = await compra('2026-04-01');

    await meses('cuenta', 0);
    expect(await preguntaDe(lineaId)).toBe('opcional_fuera_de_plazo');
    await meses('empresa', 3);
    expect(await preguntaDe(lineaId)).toBe('opcional');
    await meses('cuenta', 3);
    await meses('empresa', 0);

    expect(await preguntaDe(lineaId)).toBe('opcional_fuera_de_plazo');
    expect(await descartarContada(lineaId)).toContain(FUERA_DE_PLAZO);
  });
});
