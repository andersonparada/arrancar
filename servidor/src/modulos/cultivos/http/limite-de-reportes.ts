import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Se pidieron demasiados reportes de Cultivos en poco tiempo (HTTP 429). */
export class DemasiadosReportesDeCultivos extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_reportes_de_cultivos';

  constructor() {
    super('Pidió demasiados reportes en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/**
 * Limita por usuario cuántos reportes puede pedir por minuto: leerlos y armarlos ocupa la base y el proceso. Cada
 * llamada crea su propio contador: para que el tope sea común a varias rutas, comparta el mismo guardia entre ellas.
 */
export function limitarReportes(app: FastifyInstance, { clave, maximo }: { clave: string; maximo: number }) {
  return app.rateLimit({
    max: maximo,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `cultivos-reporte-${clave}:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosReportesDeCultivos(),
  });
}
