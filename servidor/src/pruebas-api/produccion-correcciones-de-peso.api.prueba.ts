/** D2: la corrección de peso de un lote, de punta a punta (canal de res, lomos de 45 a 40 libras). */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { abrirConteo } from './soporte/escenario-de-conteos.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { anotar, anular, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  comprarBase,
  costosDe,
  loteDeVarios,
  prepararDespiece,
  valorDe,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';

const CORRECCIONES = '/api/produccion/correcciones';
const entorno = usarEntornoApi();

let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let d: Despiece;
let cortador: ClienteApi;
let lote: { id: string };

async function anotarSalida(cantidad: string, fecha: string) {
  const renglones = [{ articuloId: d.ids.lomos!, cantidad }];
  const respuesta = await salida(h.e.cuenta.propietario, h.e, { bodegaId: h.e.bodegaId, fecha, renglones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

const pedir = (cliente: ClienteApi, ordenId: string, { lomos = '40', clave = randomUUID() as string } = {}) =>
  cliente.post(`/api/produccion/ordenes/${ordenId}/correcciones`, {
    ...{ claveDeCaptura: clave, motivo: 'La báscula se leyó mal', comprobacion: 'Se volvió a pesar' },
    productos: [{ articuloId: d.ids.lomos, cantidadCorrecta: lomos }],
  });

const ficha = async (cliente: ClienteApi, id: string) => (await cliente.get(`${CORRECCIONES}/${id}`)).cuerpo;

const aprobar = (cliente: ClienteApi, id: string, { huella = '', errorDePeso = true }) =>
  cliente.post(`${CORRECCIONES}/${id}/aprobar`, { huella, confirmaciones: { errorDePeso } });

const costos = async () => costosDe(d, (await h.e.cuenta.propietario.get(`/api/produccion/ordenes/${lote.id}`)).cuerpo);

const COSTOS_ANTES = { lomos: '1589.90', primera: '3069.88', segunda: '2543.84', costilla: '1036.38' };
const COSTOS_DESPUES = { lomos: '1444.21', primera: '3137.14', segunda: '2599.57', costilla: '1059.08' };

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'peso');
  d = await prepararDespiece(h.e, { salen: CANAL, normal: null });
  await comprarBase(h.e, d);
  const permisos = ['ver', 'crear'].map((a) => `produccion.correcciones-de-peso.${a}`);
  cortador = await usuarioConBodegas(entorno, h.e, {
    ...{ nombres: 'Carlos', bodegaIds: [h.e.bodegaId] },
    permisos: [...permisos, 'produccion.ordenes.crear', 'produccion.ordenes.ver'],
  });
  lote = (await anotar(cortador, loteDeVarios(h.e, d))).orden;
  await anotarSalida('20', '2026-12-29');
}, 120_000);

describe('corrección de peso de un lote', () => {
  let id: string;

  it('quien corta la pide sin ver ningún monto, y repetirla no crea otra', async () => {
    expect(await costos()).toMatchObject(COSTOS_ANTES);
    const clave = randomUUID();
    const pedida = await pedir(cortador, lote.id, { lomos: '40', clave });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    id = pedida.cuerpo.id;
    expect((await pedir(cortador, lote.id, { lomos: '40', clave })).cuerpo.id).toBe(id);
    expect((await pedir(cortador, lote.id, { lomos: '39', clave })).estado).toBe(409);
    expect((await pedir(cortador, lote.id, { lomos: '39' })).cuerpo.error.codigo).toBe('ya_hay_correccion_pendiente');
    expect(JSON.stringify(pedida.cuerpo)).not.toMatch(/costo/i);
    expect(await costos()).toMatchObject(COSTOS_ANTES);
  });

  it('no se aprueba sin confirmar, con una huella vieja ni sin permiso', async () => {
    const { huella, avisos } = await ficha(h.e.cuenta.propietario, id);
    expect(avisos.map((a: { codigo: string }) => a.codigo)).toContain('baja_el_peso');
    expect((await aprobar(cortador, id, { huella })).estado).toBe(403);
    const vieja = await aprobar(h.e.cuenta.propietario, id, { huella: '0'.repeat(64) });
    expect([vieja.estado, vieja.cuerpo.error.codigo]).toEqual([409, 'cambio_lo_revisado']);
    const sinConfirmar = await aprobar(h.e.cuenta.propietario, id, { huella, errorDePeso: false });
    expect(sinConfirmar.cuerpo.error.codigo).toBe('falta_confirmar_aviso');
    expect(await costos()).toMatchObject(COSTOS_ANTES);
  });

  it('aprobada: los cortes quedan con las cifras del diseño, la venta se recalcula y la contabilidad cuadra', async () => {
    const vista = await ficha(h.e.cuenta.propietario, id);
    const { huella } = vista;
    expect(vista).toMatchObject({ boletaObligatoria: false, aprobacion: { propia: false, puede: true } });
    expect(vista.recetaNombre).toBeTruthy();
    expect(vista.pedidaPorNombre).toContain('Carlos');
    // Antes de aprobar se ve todo lo que cambia, también los cortes que no cambian de peso.
    for (const corte of ['lomos', 'primera', 'segunda', 'costilla'] as const) {
      expect(vista.renglones).toContainEqual(
        expect.objectContaining({
          ...{ articuloId: d.ids[corte], costoAnterior: COSTOS_ANTES[corte], costoNuevo: COSTOS_DESPUES[corte] },
        }),
      );
    }
    expect(vista.avisos).toContainEqual(expect.objectContaining({ codigo: 'baja_el_peso', confirma: 'errorDePeso' }));
    const delCortador = await ficha(cortador, id);
    expect(delCortador.renglones.map((r: { articuloId: string }) => r.articuloId)).toEqual([d.ids.lomos]);
    expect(JSON.stringify(delCortador)).not.toMatch(/costo(Anterior|Nuevo)|huella/);
    const aprobada = await aprobar(h.e.cuenta.propietario, id, { huella });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(aprobada.cuerpo).toMatchObject({ estado: 'aprobada', fechaDeAplicacion: '2026-12-28' });
    expect(await costos()).toMatchObject(COSTOS_DESPUES);
    expect(await valorDe(d.ids.lomos!)).toBe('722.10');
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('con lo que salió ya vendido el lote no se anula, y la corrección sigue aprobada', async () => {
    const anulada = await anular(h.e.cuenta.propietario, lote.id);
    expect([anulada.estado, anulada.cuerpo.error.codigo]).toEqual([422, 'producto_ya_usado']);
    expect((await ficha(h.e.cuenta.propietario, id)).estado).toBe('aprobada');
  });

  it('un lote sin vender de este se anula: lo pendiente se retira y lo aprobado se revierte', async () => {
    await comprarBase(h.e, d);
    const otro = (await anotar(cortador, loteDeVarios(h.e, d))).orden;
    await anotarSalida('5', '2026-12-29');
    const primera = (await pedir(cortador, otro.id, { lomos: '40' })).cuerpo.id;
    const { huella } = await ficha(h.e.cuenta.propietario, primera);
    expect((await aprobar(h.e.cuenta.propietario, primera, { huella })).estado).toBe(200);
    const anulado = await anular(h.e.cuenta.propietario, otro.id);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await ficha(h.e.cuenta.propietario, primera)).estado).toBe('anulada');
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('quien anotó el lote no aprueba la corrección que pidió otro', async () => {
    await comprarBase(h.e, d);
    const propio = (await anotar(h.e.cuenta.propietario, loteDeVarios(h.e, d))).orden;
    await anotarSalida('5', '2026-12-29');
    const pedida = (await pedir(cortador, propio.id, { lomos: '40' })).cuerpo.id;
    const { huella, aprobacion } = await ficha(h.e.cuenta.propietario, pedida);
    expect(aprobacion).toEqual({ propia: true, puede: false });
    const respuesta = await aprobar(h.e.cuenta.propietario, pedida, { huella });
    expect(respuesta.cuerpo.error.codigo).toContain('aprobar_lo_propio');
    const rechazada = await h.e.cuenta.propietario.post(`${CORRECCIONES}/${pedida}/rechazar`, { motivo: 'No' });
    expect(rechazada.cuerpo.estado).toBe('rechazada');
  });

  it('el reporte de ajustes y faltantes las lista aparte, con el lote anulado', async () => {
    const ruta = '/api/inventarios/reportes/ajustes-y-faltantes?desde=2026-01-01&hasta=2099-12-31';
    const { cuerpo, estado } = await h.e.cuenta.propietario.get(ruta);
    expect(estado, JSON.stringify(cuerpo)).toBe(200);
    const grupos = new Set(cuerpo.filas.map((fila: { grupo: string }) => fila.grupo));
    expect(grupos).toEqual(new Set(['Correcciones de peso', 'Lotes de producción anulados']));
  });

  it('las pendientes salen al revisar el cierre del mes', async () => {
    await comprarBase(h.e, d);
    const otro = (await anotar(cortador, loteDeVarios(h.e, d))).orden;
    await anotarSalida('5', '2026-12-29');
    expect((await pedir(cortador, otro.id, { lomos: '40' })).estado).toBe(201);
    const { cuerpo } = await h.e.cuenta.propietario.get('/api/inventarios/cierres/2026-01-01/revision');
    expect(JSON.stringify(cuerpo)).toContain('correcciones_de_peso_pendientes');
  });

  it('con un conteo abierto, la ficha dice por qué hoy no se aprueba y deja rechazarla', async () => {
    const pendientes = (await h.e.cuenta.propietario.get(`${CORRECCIONES}?estado=pedida`)).cuerpo;
    const abierto = await abrirConteo(h.e.cuenta.propietario, h.e.bodegaId, { fecha: '2026-12-29' });
    expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
    const vista = await ficha(h.e.cuenta.propietario, pendientes[0].id);
    expect(vista.impedimento).toBeTruthy();
    expect(vista.huella).toBeUndefined();
    const ruta = `${CORRECCIONES}/${pendientes[0].id}/rechazar`;
    expect((await h.e.cuenta.propietario.post(ruta, { motivo: 'No' })).cuerpo.estado).toBe('rechazada');
  });
});
