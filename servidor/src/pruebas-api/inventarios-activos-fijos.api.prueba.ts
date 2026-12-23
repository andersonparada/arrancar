/**
 * Inventarios con Activos fijos (INV-AF y AFI-9): salida a obra o uso propio que le da su costo a un activo en
 * construcción, mantenimiento ligado a un activo, anular la salida con el aviso al otro módulo, el costo que no se anula
 * a mano y el aviso del umbral de capitalización en las entradas.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { crearArticulo, crearBodega, entrada, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { crearReferencias, datosDeArticulo } from './inventarios.soporte.js';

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
  (await propietario().get(`${RUTA_ACTIVOS}/${activoId}/costos`)).cuerpo.costos as Array<Record<string, any>>;

const datosDeSalida = (destino: string, activoFijoId: string | null, cantidad: string) => ({
  fecha: '2026-02-02',
  bodegaId: e.bodegaId,
  destino,
  conceptoDeGastoId: destino === 'obra_de_activo_fijo' ? null : e.referencias.conceptoDeGastoId,
  localidadId: null,
  departamentoId: null,
  activoFijoId,
  usoDeLaObra: destino === 'obra_de_activo_fijo' ? 'material_de_obra' : null,
  entregadoA: 'Pedro',
  observaciones: null,
  renglones: [{ articuloId: e.articuloId, cantidad, loteId: null, unidadId: null, costoTotal: null }],
});

const registrarSalida = (datos: object) => propietario().post('/api/inventarios/salidas', datos);

const salidaA = (destino: string, activoFijoId: string | null, cantidad = '2') =>
  registrarSalida(datosDeSalida(destino, activoFijoId, cantidad));

beforeAll(async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Inventarios con activos',
    usuario: 'propietarioinvaf',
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

describe('salida a obra o uso propio', () => {
  it('suma lo que salió al costo del activo en construcción y se anula junto con la salida', async () => {
    const activoId = await activoEnConstruccion();

    const salida = await salidaA('obra_de_activo_fijo', activoId, '10');
    const costos = await costosDe(activoId);

    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
    expect(salida.cuerpo).toMatchObject({ destino: 'obra_de_activo_fijo', activoFijoId: activoId });
    expect(costos).toHaveLength(1);
    expect(costos[0]).toMatchObject({ origen: 'inventario', claseDeCosto: 'construccion', monto: '50.00' });

    const anulada = await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, {
      motivo: 'Se registró en la obra equivocada',
    });
    const despues = await costosDe(activoId);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(despues[0]).toMatchObject({ estado: 'anulado' });
  });

  it('los eventos de capitalización y de costo anulado se publican al confirmar la transacción de la salida', async () => {
    const nombres: string[] = [];
    const bajas = [
      busEventos.suscribir('activos-fijos.activo_capitalizado', async () => void nombres.push('capitalizado')),
      busEventos.suscribir('activos-fijos.costo_anulado', async () => void nombres.push('anulado')),
    ];
    const activoId = await activoEnConstruccion();

    const salida = await salidaA('obra_de_activo_fijo', activoId, '3');
    expect(nombres).toEqual(['capitalizado']);
    await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, { motivo: 'Error de obra' });
    bajas.forEach((baja) => baja());

    expect(nombres).toEqual(['capitalizado', 'anulado']);
  });

  it('el costo que viene de Inventarios no se anula a mano en Activos fijos', async () => {
    const activoId = await activoEnConstruccion();
    await salidaA('obra_de_activo_fijo', activoId, '4');
    const [costo] = await costosDe(activoId);

    const anulado = await propietario().post(`/api/activos-fijos/costos/${costo!.id}/anular`, { motivo: 'A mano' });

    expect(anulado.estado).toBe(422);
    expect(anulado.cuerpo.error.codigo).toBe('costo_no_anulable');
  });

  it('no deja anular la salida si el activo ya se puso en uso, y la salida sigue vigente', async () => {
    const activoId = await activoEnConstruccion();
    const salida = await salidaA('obra_de_activo_fijo', activoId, '4');
    const poner = await propietario().post(`${RUTA_ACTIVOS}/${activoId}/poner-en-uso`, {
      fechaDeInicioDeUso: '2026-11-10',
    });
    expect(poner.estado, JSON.stringify(poner.cuerpo)).toBe(200);

    const anulada = await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, {
      motivo: 'Fuera de tiempo',
    });
    const vigente = await propietario().get(`/api/inventarios/documentos/${salida.cuerpo.id}`);

    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('salida_de_obra_no_anulable');
    expect(vigente.cuerpo.estado).toBe('vigente');
    expect((await costosDe(activoId))[0]).toMatchObject({ estado: 'vigente' });
  });

  it('rechaza una entrada con fecha anterior que cambiaría el costo de una salida a obra, y no deja nada a medias', async () => {
    const activoId = await activoEnConstruccion();
    await salidaA('obra_de_activo_fijo', activoId, '6');

    const tarde = await entrada(propietario(), {
      bodegaId: e.bodegaId,
      fecha: '2026-01-31',
      renglones: [{ articuloId: e.articuloId, cantidad: '100', costoTotal: '900.00' }],
    });

    expect(tarde.estado).toBe(422);
    expect(tarde.cuerpo.error.codigo).toBe('recalculo_cambia_salida_de_obra');
    expect(await costosDe(activoId)).toHaveLength(1);
  });

  it('no deja eliminar un activo con costo vigente de una salida, ni anulada en otra fecha', async () => {
    const activoId = await activoEnConstruccion();
    const salida = await salidaA('obra_de_activo_fijo', activoId, '5');

    const rechazado = await propietario().delete(`${RUTA_ACTIVOS}/${activoId}`);
    await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, { motivo: 'Error de obra' });
    const anulada = await propietario().delete(`${RUTA_ACTIVOS}/${activoId}`);

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('activo_con_movimientos');
    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('activo_con_costos_anulados');
  });

  it('sí deja eliminarlo cuando la salida es de hoy y se anula hoy', async () => {
    const activoId = await activoEnConstruccion();
    const [{ hoy }] = (await comoPropietario<{ hoy: string }>(
      "select to_char(now() at time zone 'America/Guatemala', 'YYYY-MM-DD') as hoy",
      [],
    )) as [{ hoy: string }];
    const datos = datosDeSalida('obra_de_activo_fijo', activoId, '5');
    const salida = await registrarSalida({ ...datos, fecha: hoy });
    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
    await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, { motivo: 'Error de obra' });

    const aceptado = await propietario().delete(`${RUTA_ACTIVOS}/${activoId}`);

    expect(aceptado.estado, JSON.stringify(aceptado.cuerpo)).toBe(204);
  });

  it('rechaza un activo que no existe, que ya está en uso o una salida sin activo', async () => {
    const enUso = await activoEnConstruccion();
    await propietario().post(`/api/activos-fijos/activos/${enUso}/costos`, {
      contrapartida: 'compra_sin_factura',
      claseDeCosto: 'importacion',
      fecha: '2026-11-05',
      monto: '2500.00',
      documentoDeSoporte: 'DUCA 26-0000123',
    });
    await propietario().post(`${RUTA_ACTIVOS}/${enUso}/poner-en-uso`, { fechaDeInicioDeUso: '2026-11-10' });

    const inexistente = await salidaA('obra_de_activo_fijo', crypto.randomUUID());
    const enServicio = await salidaA('obra_de_activo_fijo', enUso);
    const sinActivo = await salidaA('obra_de_activo_fijo', null);

    expect(inexistente.cuerpo.error.codigo).toBe('activo_de_salida_invalido');
    expect(enServicio.cuerpo.error.codigo).toBe('activo_de_salida_invalido');
    expect(sinActivo.cuerpo.error.codigo).toBe('documento_invalido');
  });
});

describe('salida a mantenimiento de un activo', () => {
  it('queda ligada al activo como gasto y no le suma costo', async () => {
    const activoId = await activoEnConstruccion();

    const salida = await salidaA('mantenimiento_de_activo_fijo', activoId, '3');

    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
    expect(salida.cuerpo).toMatchObject({
      destino: 'mantenimiento_de_activo_fijo',
      activoFijoId: activoId,
      conceptoDeGastoId: e.referencias.conceptoDeGastoId,
    });
    expect(await costosDe(activoId)).toEqual([]);
    const anulada = await propietario().post(`/api/inventarios/salidas/${salida.cuerpo.id}/anular`, {
      motivo: 'Error',
    });
    expect(anulada.estado).toBe(200);
  });
});

describe('aviso del umbral de capitalización (AFI-9)', () => {
  it('avisa en la entrada manual de un repuesto que cuesta más que el umbral, y solo avisa', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    await entorno.soporte.put('/api/configuracion/activos-fijos.capitalizacion.umbral', {
      nivel: 'empresa',
      valor: 500,
    });
    const repuesto = (
      await propietario().post(
        '/api/inventarios/articulos',
        datosDeArticulo(e.referencias, { tipoDeInventario: 'repuestos' }),
      )
    ).cuerpo.id as string;
    const mercaderia = await crearArticulo(propietario(), e.referencias);

    const caro = await entrada(propietario(), {
      bodegaId: e.bodegaId,
      fecha: '2026-02-03',
      renglones: [{ articuloId: repuesto, cantidad: '2', costoTotal: '1200.00' }],
    });
    const barato = await entrada(propietario(), {
      bodegaId: e.bodegaId,
      fecha: '2026-02-03',
      renglones: [{ articuloId: repuesto, cantidad: '2', costoTotal: '900.00' }],
    });
    const deMercaderia = await entrada(propietario(), {
      bodegaId: e.bodegaId,
      fecha: '2026-02-03',
      renglones: [{ articuloId: mercaderia, cantidad: '1', costoTotal: '9000.00' }],
    });
    await entorno.soporte.delete('/api/configuracion/activos-fijos.capitalizacion.umbral?nivel=empresa');

    expect(caro.estado, JSON.stringify(caro.cuerpo)).toBe(201);
    expect(caro.cuerpo.avisos.join(' ')).toContain('Q 600.00 por unidad');
    expect(caro.cuerpo.avisos.join(' ')).toContain('NIIF 17.5');
    expect(barato.cuerpo.avisos.join(' ')).not.toContain('NIIF 17.5');
    expect(deMercaderia.cuerpo.avisos.join(' ')).not.toContain('NIIF 17.5');
  });
});
