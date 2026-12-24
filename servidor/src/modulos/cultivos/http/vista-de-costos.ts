import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { VistaDeCostos } from '../aplicacion/dto/labor.dto.js';

export const PERMISO_VER_COSTOS = 'cultivos.costos.ver';
const PERMISO_VER_JORNALEROS = 'cultivos.jornaleros.ver';
const PERMISO_CAMBIAR_TARIFA = 'cultivos.labores.cambiar-tarifa';

/**
 * Quién mira: si ve el dinero de los ciclos (`costos.ver`) y si puede fijar la tarifa del jornal. El servidor recorta
 * los DTO; el cliente solo oculta.
 */
export function vistaDeCostosDe(solicitud: FastifyRequest): VistaDeCostos {
  const { permisos } = contextoDe(solicitud);
  return {
    verCostos: permisos.has(PERMISO_VER_COSTOS),
    puedeCambiarTarifa: permisos.has(PERMISO_CAMBIAR_TARIFA),
    verDpi: permisos.has(PERMISO_VER_JORNALEROS),
  };
}

/** Si puede ver los contratos de Parcelas (los avisos de renta en especie los nombran). */
export function puedeVerContratosDe(solicitud: FastifyRequest): boolean {
  const { permisos, modulosActivos } = contextoDe(solicitud);
  return modulosActivos.has('parcelas') && permisos.has('parcelas.contratos.ver');
}
