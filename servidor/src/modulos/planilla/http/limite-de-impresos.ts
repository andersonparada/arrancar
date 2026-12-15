import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Se pidieron demasiados recibos en PDF o reportes de planilla en poco tiempo (HTTP 429). */
export class DemasiadosImpresosDePlanilla extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_impresos_de_planilla';

  constructor() {
    super('Pidió demasiados recibos o reportes en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/**
 * Guardia que limita por usuario cuántos PDF y reportes de planilla puede pedir por minuto (S17): dibujarlos ocupa el
 * proceso. Va después de la cadena de guardias (`proteger`), porque necesita saber quién es el usuario.
 */
export function limitarImpresos(app: FastifyInstance, { clave, maximo }: { clave: string; maximo: number }) {
  return app.rateLimit({
    max: maximo,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `planilla-impreso-${clave}:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosImpresosDePlanilla(),
  });
}
