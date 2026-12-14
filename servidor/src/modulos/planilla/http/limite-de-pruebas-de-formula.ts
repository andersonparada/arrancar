import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Se probaron demasiadas fórmulas en poco tiempo (HTTP 429). */
export class DemasiadasPruebasDeFormula extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_pruebas_de_formula';

  constructor() {
    super('Probó demasiadas fórmulas en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/**
 * Guardia que limita por usuario cuántas fórmulas puede probar por minuto (S8). Va después de la cadena de guardias
 * (`proteger`), porque necesita saber quién es el usuario.
 */
export function limitarPruebasDeFormula(app: FastifyInstance, maximo: number) {
  return app.rateLimit({
    max: maximo,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `planilla-probar-formula:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadasPruebasDeFormula(),
  });
}
