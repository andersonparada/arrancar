import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { crearUsuarioConPermisos, type CuentaDePrueba } from './escenarios.js';

export const PERMISOS_PARA_AUTORIZAR = [
  'planilla.embargos.autorizar',
  'planilla.embargos.ver',
  'planilla.montos.ver',
  'planilla.descuentos.ver',
  'planilla.grupos-de-pago.ver-todos',
  'empresas.localidades.ver-todas',
];

const HOY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());

export const crearAutorizador = (entorno: EntornoApi, cuenta: CuentaDePrueba, nombres = 'Autorizador') =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres,
    apellidos: 'De embargos',
    permisos: PERMISOS_PARA_AUTORIZAR,
  });

export const levantamiento = (cambios: Record<string, unknown> = {}) => ({
  tipo: 'levantamiento',
  numero: 'L-1',
  fecha: HOY(),
  recibidaEl: HOY(),
  recibidaPor: 'Ana Pérez, oficina',
  destinoDeLoRetenido: 'devolver_al_trabajador',
  firmeza: 'consta',
  ...cambios,
});

export async function registrarLevantamiento(
  cliente: ClienteApi,
  descuentoId: string,
  cambios: Record<string, unknown> = {},
): Promise<string> {
  const ruta = `/api/planilla/descuentos/${descuentoId}/resoluciones`;
  const respuesta = await cliente.post(ruta, levantamiento(cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

export const pedirDevolucion = (
  cliente: ClienteApi,
  descuentoId: string,
  cuerpo: { resolucionId: string; monto: string },
) =>
  cliente.post(`/api/planilla/descuentos/${descuentoId}/devoluciones`, {
    ...cuerpo,
    motivo: 'El juzgado ordena devolver lo retenido',
  });

export const resolverSolicitud = (cliente: ClienteApi, autorizacionId: string, decision = 'autorizar') =>
  cliente.post(`/api/planilla/autorizaciones-de-embargos/${autorizacionId}/resolver`, { decision });

/** Levantamiento, solicitud de quien administra y autorización de otra persona. */
export async function autorizarDevolucion(
  quienes: { solicita: ClienteApi; autoriza: ClienteApi },
  descuentoId: string,
  monto: string,
): Promise<string> {
  const resolucionId = await registrarLevantamiento(quienes.solicita, descuentoId);
  const solicitud = await pedirDevolucion(quienes.solicita, descuentoId, { resolucionId, monto });
  expect(solicitud.estado, JSON.stringify(solicitud.cuerpo)).toBe(201);
  const resuelta = await resolverSolicitud(quienes.autoriza, solicitud.cuerpo.id);
  expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
  return solicitud.cuerpo.id as string;
}

/** Terminar un embargo con dinero sin entregar o con otra orden vigente: quien administra lo pide y otra persona lo autoriza. */
export async function terminarConAutorizacion(
  quienes: { solicita: ClienteApi; autoriza: ClienteApi },
  descuentoId: string,
): Promise<void> {
  const resolucionId = await registrarLevantamiento(quienes.solicita, descuentoId);
  const solicitado = await quienes.solicita.post(`/api/planilla/descuentos/${descuentoId}/terminar`, {
    motivo: 'El juzgado levantó el embargo',
    resolucionId,
  });
  expect(solicitado.estado, JSON.stringify(solicitado.cuerpo)).toBe(200);
  const bandeja = await quienes.autoriza.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada');
  const pendiente = (bandeja.cuerpo as Array<{ id: string; descuentoId: string; tipo: string }>).find(
    (solicitud) => solicitud.descuentoId === descuentoId && solicitud.tipo === 'terminar',
  );
  const resuelta = await resolverSolicitud(quienes.autoriza, pendiente!.id);
  expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
}
