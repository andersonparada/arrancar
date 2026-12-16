import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Se pidieron demasiadas terminaciones de relación en poco tiempo (HTTP 429). */
export class DemasiadasTerminaciones extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_terminaciones';

  constructor() {
    super('Pidió demasiadas terminaciones en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/** Solicitudes por minuto y por usuario entre la terminación individual y la de lote (un lote de hasta 500 cuenta como una). */
export const TERMINACIONES_POR_MINUTO = 10;

/** Una sola guardia por aplicación: así todas las rutas comparten el mismo contador y no se pueden alternar. */
const guardias = new WeakMap<FastifyInstance, ReturnType<FastifyInstance['rateLimit']>>();

/**
 * Guardia que limita por usuario cuántas terminaciones de relación y eliminaciones de ficha puede pedir por minuto, individuales, en lote y de ficha juntas
 * (CWE-799): la regla de la protección registrada no debe poder sondearse a gran velocidad. Va después de `proteger`, porque
 * necesita saber quién es el usuario.
 */
export function limitarTerminaciones(app: FastifyInstance) {
  const existente = guardias.get(app);
  if (existente) return existente;
  const guardia = app.rateLimit({
    max: TERMINACIONES_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `planilla-terminar:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadasTerminaciones(),
  });
  guardias.set(app, guardia);
  return guardia;
}
