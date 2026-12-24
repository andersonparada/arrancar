import type { FastifyInstance } from 'fastify';
import { contextoDe } from '../../compartido/http/contexto-de-la-solicitud.js';
import { DemasiadosCambiosDeUsuarios } from '../dominio/errores.js';

/** Constante de seguridad, muy por encima de lo que se hace a mano. */
export const CAMBIOS_DE_USUARIOS_POR_MINUTO = 60;

/**
 * Guardia que limita por usuario de la sesión las escrituras de usuarios; va después de `proteger`. Se crea una sola
 * vez y se comparte entre las rutas: así cuentan juntas.
 */
export function limitarCambiosDeUsuarios(app: FastifyInstance) {
  return app.rateLimit({
    max: CAMBIOS_DE_USUARIOS_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `cambios-de-usuarios:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosCambiosDeUsuarios(),
  });
}
