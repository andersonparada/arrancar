import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { VistaDeCargos } from '../aplicacion/dto/cargo-de-depreciacion.dto.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

/** Quién mira los cargos por depreciación (S-2): si ve costos. El servidor decide; el cliente solo oculta. */
export function vistaDeCargosDe(solicitud: FastifyRequest): VistaDeCargos {
  return { verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS) };
}
