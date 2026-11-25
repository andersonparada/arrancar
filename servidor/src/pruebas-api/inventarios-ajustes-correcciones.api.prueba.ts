/**
 * El error de registro referido a la salida que corrige (INV-9, V-6): entra al costo de esa salida, solo en un mes
 * cerrado, nunca de más, no corrige obra o uso propio, lleva el destino original en el evento y la salida corregida no
 * se anula hasta anular la corrección. También el sobrante de PEPS y el costo escrito (V-5).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularAjuste, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { crearBodega, entrada, prepararKardex, salida, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
const aprobados: Array<Record<string, any>> = [];
let e: EscenarioDeKardex;
let aprobador: ClienteApi;
let salidaDocumentoId: string;
let salidaMovimientoId: string;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const existencia = async () => (await existenciasPorBodega(propietario(), e.articuloId))[e.bodegaId];

const correccion = (cantidad: string, origen = salidaMovimientoId) =>
  registrarAjuste(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-08-05',
    lineas: [{ articuloId: e.articuloId, cantidad, causa: 'error_de_registro', movimientoDeOrigenId: origen }],
  });

/** Entraron 1,000 lb a Q2.00; el 10 de julio salieron 100 lb (Q200.00) y julio se cerró. */
beforeAll(async () => {
  busEventos.suscribir('inventarios.ajuste_aprobado', (datos) => {
    aprobados.push(datos);
  });
  e = await prepararKardex(entorno, 'ajustescorr');
  aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Aprueba correcciones',
    apellidos: 'Ajustes',
    permisos: [
      'inventarios.ajustes.ver',
      'inventarios.ajustes.aprobar',
      'inventarios.ajustes.anular',
      'inventarios.bodegas.ver-todas',
      'inventarios.costos.ver',
    ],
  });
  await entrada(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-07-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '1000', costoTotal: '2000.00' }],
  });
  const gasto = await salida(propietario(), e, {
    bodegaId: e.bodegaId,
    fecha: '2026-07-10',
    renglones: [{ articuloId: e.articuloId, cantidad: '100' }],
  });
  salidaDocumentoId = gasto.cuerpo.id;
  const [movimiento] = await comoPropietario<{ id: string }>(
    'select id from inventarios.movimientos where documento_id = $1',
    [salidaDocumentoId],
  );
  salidaMovimientoId = movimiento!.id;
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('en un mes abierto no se corrige', () => {
  it('la salida de julio, con julio abierto, se anula y se registra bien (VC-3)', async () => {
    const respuesta = await correccion('10');

    expect(respuesta.estado).toBe(422);
    expect(codigo(respuesta)).toBe('error_de_registro_en_mes_abierto');
  });
});

describe('con julio cerrado', () => {
  beforeAll(async () => {
    expect((await cerrarMes(propietario(), '2026-07-01')).estado).toBe(200);
  });

  it('exige una salida real del mismo artículo y que no se corrija de más', async () => {
    expect(codigo(await correccion('10', crypto.randomUUID()))).toBe('error_de_registro_sin_salida');
    const demasiado = await correccion('101');

    expect(demasiado.estado).toBe(422);
    expect(codigo(demasiado)).toBe('error_de_registro_mayor_que_la_salida');
  });

  it('no corrige la salida de una bodega con un ajuste de otra bodega', async () => {
    const otraBodegaId = await crearBodega(propietario());
    const respuesta = await registrarAjuste(propietario(), {
      bodegaId: otraBodegaId,
      fecha: '2026-08-05',
      lineas: [
        {
          articuloId: e.articuloId,
          cantidad: '90',
          causa: 'error_de_registro',
          movimientoDeOrigenId: salidaMovimientoId,
        },
      ],
    });

    expect(respuesta.estado).toBe(422);
    expect(codigo(respuesta)).toBe('error_de_registro_sin_salida');
  });

  it('entra al costo de la salida, revierte su destino en el evento y no cambia el costo del método', async () => {
    const registrado = (await correccion('90')).cuerpo;
    expect(registrado.lineas[0]).toMatchObject({
      causa: 'error_de_registro',
      movimientoDeOrigenId: salidaMovimientoId,
    });

    const aprobado = await aprobarAjuste(aprobador, registrado.id);

    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(aprobado.cuerpo.lineas[0]).toMatchObject({ costoTotal: '180.00', requiereFactura: false });
    expect(await existencia()).toBe('990.0000');
    const evento = aprobados.find((datos) => datos.ajusteId === registrado.id)!;
    expect(evento.renglones[0]).toMatchObject({
      causa: 'error_de_registro',
      movimientoDeOrigenId: salidaMovimientoId,
      destinoDelSobrante: null,
      costoCentavos: 18_000,
      destinoOriginal: {
        documentoId: salidaDocumentoId,
        clase: 'salida_por_consumo',
        destino: 'gasto',
        conceptoDeGastoId: e.referencias.conceptoDeGastoId,
      },
    });
    const [movimiento] = await comoPropietario<{ costo_del_metodo: boolean; movimiento_de_origen_id: string }>(
      `select costo_del_metodo, movimiento_de_origen_id from inventarios.movimientos
        where documento_id = $1 and vigente`,
      [aprobado.cuerpo.documentoId],
    );
    expect(movimiento).toEqual({ costo_del_metodo: false, movimiento_de_origen_id: salidaMovimientoId });
  });

  it('lo ya corregido cuenta: quedan 10 lb por corregir', async () => {
    const respuesta = await correccion('11');

    expect(codigo(respuesta)).toBe('error_de_registro_mayor_que_la_salida');
    expect(respuesta.cuerpo.error.detalles).toMatchObject({ disponible: '10.0000' });
    expect((await correccion('10')).estado).toBe(201);
  });

  it('una salida corregida no se anula (aunque se reabra el mes) hasta anular la corrección', async () => {
    const [vigente] = await comoPropietario<{ id: string }>(
      `select a.id from inventarios.ajustes a where a.empresa_id = $1 and a.estado = 'aprobado'`,
      [e.cuenta.empresaId],
    );
    const reabierto = await propietario().post('/api/inventarios/cierres/2026-07-01/reabrir', {
      motivo: 'Faltó corregir otra cosa',
    });
    expect(reabierto.estado).toBe(200);

    const intento = await propietario().post(`/api/inventarios/salidas/${salidaDocumentoId}/anular`, {
      motivo: 'Mal registrada',
    });

    expect(intento.estado).toBe(422);
    expect(codigo(intento)).toBe('documento_con_correcciones');
    expect((await anularAjuste(aprobador, vigente!.id)).cuerpo.estado).toBe('anulado');
    const anulada = await propietario().post(`/api/inventarios/salidas/${salidaDocumentoId}/anular`, {
      motivo: 'Mal registrada',
    });
    expect(anulada.cuerpo.estado).toBe('anulado');
    expect(await existencia()).toBe('1000.0000');
  });
});

describe('los sobrantes sin referencia y con PEPS', () => {
  it('sin ninguna entrada con costo real pide el costo a mano y con él entra', async () => {
    const otro = await prepararKardex(entorno, 'ajustessinref');
    const sinCosto = await registrarAjuste(otro.cuenta.propietario, {
      bodegaId: otro.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: otro.articuloId, cantidad: '5' }],
    });
    const aprobadorDeOtro = await crearUsuarioConPermisos(entorno, otro.cuenta, {
      nombres: 'Aprueba sin referencia',
      apellidos: 'Ajustes',
      permisos: [
        'inventarios.ajustes.ver',
        'inventarios.ajustes.aprobar',
        'inventarios.bodegas.ver-todas',
        'inventarios.costos.ver',
      ],
    });

    const intento = await aprobarAjuste(aprobadorDeOtro, sinCosto.cuerpo.id);
    expect(intento.estado).toBe(400);
    expect(codigo(intento)).toBe('costo_manual_requerido');
    const conCosto = await registrarAjuste(otro.cuenta.propietario, {
      bodegaId: otro.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: otro.articuloId, cantidad: '5', costoTotal: '7.50' }],
    });

    const aprobado = await aprobarAjuste(aprobadorDeOtro, conCosto.cuerpo.id);

    expect(aprobado.cuerpo.lineas[0].costoTotal).toBe('7.50');
    expect(await cuadreDelKardex(otro.cuenta.empresaId)).toEqual([]);
  });
});
