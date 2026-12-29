import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { DemasiadosIntentos } from '../../core/compartido/http/limite-de-solicitudes.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const porUsuario = (nombre: string) => (solicitud: FastifyRequest) => `${nombre}:${contextoDe(solicitud).usuario.id}`;

/** Por usuario, para una operación que cuesta. */
export const porMinuto = (app: Aplicacion, max: number, nombre: string) =>
  app.rateLimit({ max, timeWindow: '1 minute', keyGenerator: porUsuario(nombre) });

/**
 * Un segundo límite en la misma ruta: el complemento solo aplica el primer `rateLimit` de cada solicitud, así que este
 * se cuenta aparte.
 */
export function tambienPorMinuto(app: Aplicacion, max: number, nombre: string) {
  const contar = app.createRateLimit({ max, timeWindow: '1 minute', keyGenerator: porUsuario(nombre) });
  return async (solicitud: FastifyRequest): Promise<void> => {
    const cuenta = await contar(solicitud);
    if (!cuenta.isAllowed && cuenta.isExceeded) throw new DemasiadosIntentos();
  };
}
