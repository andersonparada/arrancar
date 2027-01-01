/** Lo común de las pruebas de la corrección de peso de un lote (D2). */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { salida } from './escenario-de-kardex.js';
import { ORDENES, usuarioConBodegas } from './escenario-de-lotes.js';
import type { EscenarioDeProduccion } from './escenario-de-produccion.js';

export const CORRECCIONES = '/api/produccion/correcciones';

/** Quien corta: anota lotes y pide correcciones, sin ver costos. */
export function cortadorDe(
  entorno: EntornoApi,
  e: EscenarioDeProduccion,
  { nombres = 'Carlos', bodegaIds = [e.bodegaId] } = {},
) {
  const permisos = ['ver', 'crear'].map((accion) => `produccion.correcciones-de-peso.${accion}`);
  return usuarioConBodegas(entorno, e, {
    ...{ nombres, bodegaIds },
    permisos: [...permisos, 'produccion.ordenes.crear', 'produccion.ordenes.ver'],
  });
}

/** Lo bueno que de verdad dio cada artículo: `{ [articuloId]: cantidad }`. */
export const pedirCorreccion = (cliente: ClienteApi, ordenId: string, correctas: Record<string, string>) =>
  cliente.post(`${ORDENES}/${ordenId}/correcciones`, {
    ...{ claveDeCaptura: randomUUID(), motivo: 'La báscula se leyó mal', comprobacion: 'Se volvió a pesar' },
    productos: Object.entries(correctas).map(([articuloId, cantidadCorrecta]) => ({ articuloId, cantidadCorrecta })),
  });

export async function correccionPedida(cliente: ClienteApi, ordenId: string, correctas: Record<string, string>) {
  const respuesta = await pedirCorreccion(cliente, ordenId, correctas);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

export const fichaDeCorreccion = async (cliente: ClienteApi, id: string) =>
  (await cliente.get(`${CORRECCIONES}/${id}`)).cuerpo;

const TODO = { errorDePeso: true, noEsLaMismaDiferencia: true, vioElConteoAnulado: true };

export const aprobarConHuella = (cliente: ClienteApi, id: string, huella: string) =>
  cliente.post(`${CORRECCIONES}/${id}/aprobar`, { huella, confirmaciones: TODO });

/** Mira la ficha y la aprueba con su huella, confirmando todo. */
export async function intentarAprobar(cliente: ClienteApi, id: string) {
  const { huella } = await fichaDeCorreccion(cliente, id);
  return aprobarConHuella(cliente, id, huella ?? '0'.repeat(64));
}

export async function aprobarCorreccion(cliente: ClienteApi, id: string) {
  const respuesta = await intentarAprobar(cliente, id);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

/** Una salida a gasto de un artículo. */
export async function sacarAGasto(
  e: EscenarioDeProduccion,
  { articuloId, cantidad, fecha = '2026-12-29', bodegaId = e.bodegaId, loteId = '' }: Record<string, string>,
) {
  const renglones = [{ articuloId: articuloId!, cantidad: cantidad!, ...(loteId ? { loteId } : {}) }];
  const respuesta = await salida(e.cuenta.propietario, e, { bodegaId, fecha, renglones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}
