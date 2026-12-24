import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ObtenerCatalogosDeLaCaja } from '../aplicacion/casos-uso/movimientos/obtener-catalogos-de-la-caja.js';

/**
 * Los medios de pago y conceptos de la pantalla Caja. Sirven a varios permisos (mover dinero o contar), así que la ruta
 * pide la sesión y el módulo, y el caso de uso exige uno de ellos.
 */
export function rutasCatalogosDeLaCaja(obtener: ObtenerCatalogosDeLaCaja): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/caja/catalogos', {
      schema: { tags: ['Ventas y cobros'] },
      preHandler: proteger({ modulo: 'cuentas-por-cobrar' }),
      handler: (solicitud) => obtener.ejecutar(operadorDe(solicitud)),
    });
  };
}
