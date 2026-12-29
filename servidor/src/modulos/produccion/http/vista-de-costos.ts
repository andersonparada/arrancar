import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

export const PERMISO_VER_COSTOS = 'produccion.costos.ver';

export const vistaDe = (solicitud: FastifyRequest) => ({
  verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS),
});
