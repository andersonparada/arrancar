import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Constantes de seguridad (CWE-770): los reportes de cartera recorren toda la historia de la empresa. */
const CONSULTAS_POR_MINUTO = 30;
const EXPORTACIONES_POR_MINUTO = 10;

/** Se pidieron demasiados reportes en poco tiempo (HTTP 429). */
export class DemasiadosReportesDeCartera extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_reportes';

  constructor() {
    super('Pidió demasiados reportes en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

function limitador(app: FastifyInstance, { clase, max }: { clase: string; max: number }) {
  return app.rateLimit({
    max,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `${clase}:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosReportesDeCartera(),
  });
}

/**
 * Los dos límites por usuario, uno de consultas y otro de Excel. Se crean una vez y los comparten todos los reportes del
 * grupo: cada `app.rateLimit()` cuenta aparte.
 */
export const limitesDeReportes = (app: FastifyInstance, grupo: string) => ({
  consultas: limitador(app, { clase: `reportes-${grupo}`, max: CONSULTAS_POR_MINUTO }),
  exportaciones: limitador(app, { clase: `exportaciones-${grupo}`, max: EXPORTACIONES_POR_MINUTO }),
});

export const limitesDeReportesDeCartera = (app: FastifyInstance) => limitesDeReportes(app, 'de-cartera');
