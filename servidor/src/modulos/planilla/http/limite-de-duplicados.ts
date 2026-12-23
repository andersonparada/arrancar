import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Las revisiones de duplicados que un usuario puede pedir por minuto: la pantalla pide una al guardar el reparto. */
export const REVISIONES_DE_DUPLICADOS_POR_MINUTO = 10;

/** Se revisaron posibles duplicados demasiadas veces en poco tiempo (HTTP 429). */
export class DemasiadasRevisionesDeDuplicados extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_revisiones_de_duplicados';

  constructor() {
    super('Pidió demasiadas revisiones de personas repetidas en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/** Limita por usuario la búsqueda de parecidos en toda la empresa. Va después de `proteger`. */
export function limitarDuplicados(app: FastifyInstance) {
  return app.rateLimit({
    max: REVISIONES_DE_DUPLICADOS_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `planilla-duplicados:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadasRevisionesDeDuplicados(),
  });
}
