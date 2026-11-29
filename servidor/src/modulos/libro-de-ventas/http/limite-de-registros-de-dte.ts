import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Veinte solicitudes por minuto por usuario: cada una trae hasta 100 filas y cada fila es un registro completo. */
const SOLICITUDES_POR_MINUTO = 20;

/** Se pidieron demasiados registros de la bandeja en poco tiempo (HTTP 429). */
export class DemasiadosRegistrosDeDte extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_registros_de_dte';

  constructor() {
    super('Registró demasiados DTE en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/** Guardia que limita por usuario los registros de la bandeja. Va después de la cadena de guardias (`proteger`). */
export function limitarRegistrosDeDte(app: FastifyInstance) {
  return app.rateLimit({
    max: SOLICITUDES_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `registrar-dte-emitido:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosRegistrosDeDte(),
  });
}
