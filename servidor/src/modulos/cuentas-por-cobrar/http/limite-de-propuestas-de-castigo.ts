import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Constante de seguridad (CWE-400): la ventana la repite al cambiar el monto o la fecha. */
const PROPUESTAS_POR_MINUTO = 60;

export class DemasiadasPropuestasDeCastigo extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_propuestas';

  constructor() {
    super('Pidió demasiadas veces el cálculo del castigo. Espere un minuto e intente de nuevo.');
  }
}

export const limiteDePropuestasDeCastigo = (app: FastifyInstance) =>
  app.rateLimit({
    max: PROPUESTAS_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `propuesta-de-castigo:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadasPropuestasDeCastigo(),
  });
