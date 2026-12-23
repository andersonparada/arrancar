import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** La pantalla guarda al cerrar cada tarjeta y a los 15 segundos del último cambio. */
export const BORRADORES_POR_MINUTO = 20;

/** Se guardó el borrador demasiadas veces en poco tiempo (HTTP 429). */
export class DemasiadosBorradores extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_borradores';

  constructor() {
    super('Se guardó el borrador demasiadas veces seguidas. Espere un minuto.');
  }
}

/** Limita por usuario. Va después de `proteger`. */
export function limitarBorradores(app: FastifyInstance) {
  return app.rateLimit({
    max: BORRADORES_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `planilla-borradores:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosBorradores(),
  });
}
