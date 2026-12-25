import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Se pidieron demasiados Excel de reportes en poco tiempo (HTTP 429). */
export class DemasiadasExportacionesContables extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_exportaciones_contables';

  constructor() {
    super('Pidió demasiados archivos de Excel en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

const POR_MINUTO = 10;

/** Guardia por usuario, sumando los cinco reportes: cada Excel lee el rango entero. Va después de `proteger`. */
export function limitarExportaciones(app: FastifyInstance) {
  return app.rateLimit({
    max: POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `contabilidad-excel:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadasExportacionesContables(),
  });
}
