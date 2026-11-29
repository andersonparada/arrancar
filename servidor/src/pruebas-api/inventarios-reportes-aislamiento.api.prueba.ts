/**
 * R-3 en los reportes: con dos bodegueros, cada uno recibe solo las cantidades de su bodega en el kardex, las existencias
 * valuadas (de los movimientos y de un cierre), la rotación y los consumos; nada de la otra.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import {
  crearArticulo,
  crearBodega,
  entrada,
  prepararKardex,
  salida,
  type EscenarioDeKardex,
} from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { trasladar } from './soporte/escenario-de-traslados.js';

const entorno = usarEntornoApi();
const REPORTES = '/api/inventarios/reportes';
const PERMISOS = ['inventarios.reportes.ver', 'inventarios.existencias.ver', 'inventarios.costos.ver'];

let e: EscenarioDeKardex;
let bodega1: string;
let bodega2: string;
let articulo: string;
let bodeguero1: ClienteApi;
let bodeguero2: ClienteApi;

const cantidades = (reporte: any, clave = 'cantidad') => reporte.filas.map((f: any) => f.celdas[clave]);

async function asignar(administrador: ClienteApi, cliente: ClienteApi, bodegaId: string) {
  const usuarioId = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const respuesta = await administrador.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
  expect(respuesta.estado).toBe(200);
}

beforeAll(async () => {
  e = await prepararKardex(entorno, 'reportesaislamiento');
  const propietario = e.cuenta.propietario;
  [bodega1, bodega2] = [e.bodegaId, await crearBodega(propietario)];
  articulo = await crearArticulo(propietario, e.referencias);
  const nuevo = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Reportes', permisos });
  const jefe = await nuevo('Jefe', ['inventarios.bodegas.asignar', 'inventarios.bodegas.ver']);
  bodeguero1 = await nuevo('Uno', PERMISOS);
  bodeguero2 = await nuevo('Dos', PERMISOS);
  await asignar(jefe, bodeguero1, bodega1);
  await asignar(jefe, bodeguero2, bodega2);
  const compra = (bodegaId: string, cantidad: string, costoTotal: string) =>
    entrada(propietario, {
      bodegaId,
      fecha: '2025-11-03',
      renglones: [{ articuloId: articulo, cantidad, costoTotal }],
    });
  await compra(bodega1, '100', '200.00');
  await compra(bodega2, '50', '115.00');
  await salida(propietario, e, {
    bodegaId: bodega2,
    fecha: '2025-11-05',
    renglones: [{ articuloId: articulo, cantidad: '40' }],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('existencias valuadas por bodeguero', () => {
  it('de los movimientos: cada uno ve su bodega y el reporte lo dice', async () => {
    const uno = (await bodeguero1.get(`${REPORTES}/existencias-valuadas?corte=2025-11-30`)).cuerpo;
    const dos = (await bodeguero2.get(`${REPORTES}/existencias-valuadas?corte=2025-11-30`)).cuerpo;

    expect(cantidades(uno).filter(Boolean)).toEqual(['100.0000']);
    expect(cantidades(dos).filter(Boolean)).toEqual(['10.0000']);
    expect(uno.avisos).toEqual(['Solo las bodegas asignadas.']);
  });

  it('de un cierre: la foto también se limita a la bodega del usuario', async () => {
    expect((await cerrarMes(e.cuenta.propietario, '2025-11-01')).estado).toBe(200);

    const uno = (await bodeguero1.get(`${REPORTES}/existencias-valuadas?corte=2025-11-30`)).cuerpo;
    const dos = (await bodeguero2.get(`${REPORTES}/existencias-valuadas?corte=2025-11-30`)).cuerpo;

    expect(uno.encabezado[1].valor).toContain('cierre de 2025-11');
    expect(cantidades(uno).filter(Boolean)).toEqual(['100.0000']);
    expect(cantidades(dos).filter(Boolean)).toEqual(['10.0000']);
  });
});

describe('otros reportes por bodeguero', () => {
  it('el kardex pide su bodega y trae su propio saldo; sin bodega se niega', async () => {
    const propio = await bodeguero2.get(`${REPORTES}/kardex?articuloId=${articulo}&bodegaId=${bodega2}`);
    const ajeno = await bodeguero2.get(`${REPORTES}/kardex?articuloId=${articulo}&bodegaId=${bodega1}`);
    const sinBodega = await bodeguero2.get(`${REPORTES}/kardex?articuloId=${articulo}`);

    expect(cantidades(propio.cuerpo, 'saldo')).toEqual(['50.0000', '10.0000']);
    expect(ajeno.estado).toBe(404);
    expect(sinBodega.estado).toBe(403);
  });

  it('la rotación y los consumos solo cuentan lo de su bodega', async () => {
    const periodo = 'desde=2025-11-01&hasta=2025-11-30';
    const rotacionUno = (await bodeguero1.get(`${REPORTES}/rotacion?${periodo}`)).cuerpo;
    const consumosUno = (await bodeguero1.get(`${REPORTES}/consumos-por-destino?${periodo}`)).cuerpo;
    const consumosDos = (await bodeguero2.get(`${REPORTES}/consumos-por-destino?${periodo}`)).cuerpo;

    expect(cantidades(rotacionUno, 'salidas')).toEqual(['0.0000']);
    expect(consumosUno.filas).toEqual([]);
    expect(consumosDos.filas[0].celdas).toMatchObject({ renglones: 1, costo: '84.00' });
  });
});

describe('rotación con un traslado entre bodegas', () => {
  it('quien solo ve el destino cuenta lo recibido, sin restarle lo que salió de la bodega ajena', async () => {
    const traslado = await trasladar(e.cuenta.propietario, {
      origen: bodega1,
      destino: bodega2,
      fecha: '2025-12-05',
      renglones: [{ articuloId: articulo, cantidad: '5' }],
    });
    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);

    const rotacionDos = (await bodeguero2.get(`${REPORTES}/rotacion?desde=2025-12-01&hasta=2025-12-31`)).cuerpo;

    // Bodega 2: inicial 10, final 10 + 5 = 15; la media es 12.5 (con el error daba 10).
    expect(cantidades(rotacionDos, 'existenciaMedia')).toEqual(['12.5000']);
  });
});
