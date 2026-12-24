import type { FastifyRequest } from 'fastify';
import type { PeticionDeSoporte, RastroDeSoporte } from '../aplicacion/rastro-de-soporte.js';
import { contextoDe } from './contexto-de-la-solicitud.js';

let rastro: RastroDeSoporte | null = null;

/** La bitácora lo entrega al armarse; así el núcleo de las guardias no sabe dónde se guarda. */
export function usarRastroDeSoporte(nuevo: RastroDeSoporte): void {
  rastro = nuevo;
}

/** @throws Error si nadie lo entregó: sin rastro, soporte no escribe. */
export function rastroDeSoporte(): RastroDeSoporte {
  if (!rastro) throw new Error('Falta el rastro de soporte: la bitácora no se armó.');
  return rastro;
}

/** El único dato de la consulta que se anota: distingue el ensayo de una importación de la que sí guarda. */
function indicadorDeEnsayo(consulta: unknown): Pick<PeticionDeSoporte, 'ensayo'> {
  const { ensayo } = (consulta ?? {}) as { ensayo?: unknown };
  return ensayo === undefined ? {} : { ensayo: String(ensayo) === 'true' };
}

/** Los datos de la petición de soporte que van a la bitácora: método, ruta, permisos e ids, nunca el cuerpo. */
export function peticionDeSoporte(solicitud: FastifyRequest, permisos: string[]): PeticionDeSoporte {
  const { usuario, empresa } = contextoDe(solicitud);
  return {
    usuarioId: usuario.id,
    empresaId: empresa?.id ?? null,
    direccionIp: solicitud.ip ?? null,
    metodo: solicitud.method,
    ruta: solicitud.routeOptions.url ?? '',
    permisos,
    ids: solicitud.params,
    ...indicadorDeEnsayo(solicitud.query),
  };
}
