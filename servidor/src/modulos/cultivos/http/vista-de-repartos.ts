import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { VistaDeRepartos } from '../aplicacion/dto/reparto.dto.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

/** Quién mira los repartos (S-2): si ve costos. El servidor decide; el cliente solo oculta. */
export function vistaDeRepartosDe(solicitud: FastifyRequest): VistaDeRepartos {
  return { verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS) };
}
