/**
 * U-7 de Multimoneda: devolución de una salida a obra (entrada ligada a la salida que manda a Activos fijos un costo
 * negativo con origen «inventario») y reclasificación de un costo entre activos en construcción.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { crearArticulo, crearBodega, entrada, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { crearReferencias } from './inventarios.soporte.js';

const entorno = usarEntornoApi();
const RUTA_ACTIVOS = '/api/activos-fijos/activos';
let e: EscenarioDeKardex;
let claseId: string;

const propietario = () => e.cuenta.propietario;

async function activoEnConstruccion(): Promise<string> {
  const creado = await propietario().post(RUTA_ACTIVOS, datosDeActivo(claseId));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id;
}

const costosDe = async (activoId: string) =>
  (await propietario().get(`${RUTA_ACTIVOS}/${activoId}/costos`)).cuerpo as {
    costos: Array<Record<string, any>>;
    total: string;
  };

const salidaAObra = (activoFijoId: string, cantidad: string) =>
  propietario().post('/api/inventarios/salidas', {
    fecha: '2026-02-02',
    bodegaId: e.bodegaId,
    destino: 'obra_de_activo_fijo',
    conceptoDeGastoId: null,
    localidadId: null,
    departamentoId: null,
    activoFijoId,
    usoDeLaObra: 'material_de_obra',
    entregadoA: 'Pedro',
    observaciones: null,
    renglones: [{ articuloId: e.articuloId, cantidad, loteId: null, unidadId: null, costoTotal: null }],
  });

const devolver = (salida: { renglones: Array<{ movimientoId: string }> }, cantidad: string) =>
  propietario().post('/api/inventarios/devoluciones-de-obra', {
    fecha: '2026-02-03',
    observaciones: null,
    renglones: [{ movimientoDeSalidaId: salida.renglones[0]!.movimientoId, cantidad }],
  });

beforeAll(async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Devolución de obra',
    usuario: 'propietariodevobra',
    modulos: ['terceros', 'libro-de-compras', 'inventarios', 'activos-fijos'],
  });
  const referencias = await crearReferencias(cuenta.propietario);
  const bodegaId = await crearBodega(cuenta.propietario);
  const articuloId = await crearArticulo(cuenta.propietario, referencias);
  e = { cuenta, referencias, bodegaId, articuloId };
  claseId = await claseDe(cuenta, 'Vehículos');
  await entrada(propietario(), {
    bodegaId,
    fecha: '2026-02-01',
    renglones: [{ articuloId, cantidad: '100', costoTotal: '500.00' }],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('devolución de obra', () => {
  it('devuelve a la bodega al costo de la salida y resta ese costo del activo con un costo negativo', async () => {
    const activoId = await activoEnConstruccion();
    const salida = await salidaAObra(activoId, '10');

    const devolucion = await devolver(salida.cuerpo, '4');
    const { costos, total } = await costosDe(activoId);

    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    expect(devolucion.cuerpo).toMatchObject({ clase: 'devolucion_de_obra', costoTotal: '20.00' });
    expect(costos.map((c) => c.monto).sort()).toEqual(['-20.00', '50.00']);
    expect(costos.find((c) => c.monto === '-20.00')).toMatchObject({
      origen: 'inventario',
      claseDeCosto: 'construccion',
    });
    expect(total).toBe('30.00');
  });

  it('no devuelve más de lo que salió', async () => {
    const activoId = await activoEnConstruccion();
    const salida = await salidaAObra(activoId, '3');

    const demasiado = await devolver(salida.cuerpo, '4');

    expect(demasiado.estado).toBe(422);
    expect(demasiado.cuerpo.error.codigo).toBe('devolucion_de_obra_mayor_que_la_salida');
    expect((await costosDe(activoId)).costos).toHaveLength(1);
  });

  it('la salida con devolución vigente no se anula; al anular la devolución el costo vuelve y ya se puede anular la salida', async () => {
    const activoId = await activoEnConstruccion();
    const salida = await salidaAObra(activoId, '10');
    const devolucion = await devolver(salida.cuerpo, '4');

    const bloqueada = await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, {
      motivo: 'Error',
    });
    const devolucionAnulada = await propietario().post(
      `/api/inventarios/devoluciones-de-obra/${devolucion.cuerpo.id}/anular`,
      { motivo: 'Se devolvió por error' },
    );
    const conLaSalida = await costosDe(activoId);
    const salidaAnulada = await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, {
      motivo: 'Error',
    });

    expect(bloqueada.estado).toBe(422);
    expect(bloqueada.cuerpo.error.codigo).toBe('salida_de_obra_con_devoluciones');
    expect(devolucionAnulada.estado, JSON.stringify(devolucionAnulada.cuerpo)).toBe(200);
    expect(conLaSalida.total).toBe('50.00');
    expect(salidaAnulada.estado, JSON.stringify(salidaAnulada.cuerpo)).toBe(200);
    expect((await costosDe(activoId)).total).toBe('0.00');
  });
});

describe('reclasificar costo', () => {
  const costoManual = (activoId: string) =>
    propietario().post(`${RUTA_ACTIVOS}/${activoId}/costos`, {
      contrapartida: 'compra_sin_factura',
      claseDeCosto: 'importacion',
      fecha: '2026-02-05',
      monto: '800.00',
      documentoDeSoporte: 'DUCA 26-0000555',
    });

  it('pasa un costo a otro activo en construcción, anula el original con su motivo y suma en el destino', async () => {
    const [origenId, destinoId] = [await activoEnConstruccion(), await activoEnConstruccion()];
    const costo = await costoManual(origenId);

    const reclasificado = await propietario().post(`/api/activos-fijos/costos/${costo.cuerpo.id}/reclasificar`, {
      activoDestinoId: destinoId,
      motivo: 'Era de la otra obra',
    });

    expect(reclasificado.estado, JSON.stringify(reclasificado.cuerpo)).toBe(200);
    expect(reclasificado.cuerpo).toMatchObject({ activoId: destinoId, monto: '800.00', estado: 'vigente' });
    expect((await costosDe(origenId)).costos[0]).toMatchObject({
      estado: 'anulado',
      motivoDeAnulacion: 'Era de la otra obra',
    });
    expect((await costosDe(destinoId)).total).toBe('800.00');
  });

  it('no pasa el costo que viene de una salida de Inventarios', async () => {
    const [origenId, destinoId] = [await activoEnConstruccion(), await activoEnConstruccion()];
    await salidaAObra(origenId, '2');
    const [costo] = (await costosDe(origenId)).costos;

    const rechazado = await propietario().post(`/api/activos-fijos/costos/${costo!.id}/reclasificar`, {
      activoDestinoId: destinoId,
      motivo: 'Era de la otra obra',
    });

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('costo_no_anulable');
  });
});
