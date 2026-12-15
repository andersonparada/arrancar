import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { VistaDeDivisiones } from '../aplicacion/dto/division.dto.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

/** Quién mira las divisiones (S-2): si ve costos. El servidor decide; el cliente solo oculta. */
export function vistaDeDivisionesDe(solicitud: FastifyRequest): VistaDeDivisiones {
  const { permisos } = contextoDe(solicitud);
  return { verCostos: permisos.has(PERMISO_VER_COSTOS), puedeEditarCiclos: permisos.has('cultivos.ciclos.editar') };
}
