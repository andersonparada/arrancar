import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ComprobantesDeMovimientosControlador } from './comprobantes-de-movimientos.controlador.js';
import { esquemaParamsMovimiento } from './movimientos.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/movimientos';

/**
 * Subir el comprobante (PDF o foto) antes de registrar el movimiento: la ruta pide la sesión y el módulo y el caso de uso
 * exige el permiso de algún tipo de movimiento. Abrirlo, con `movimientos.ver`.
 */
export function rutasDeComprobantes(controlador: ComprobantesDeMovimientosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(`${RUTA}/comprobantes`, {
      schema: { tags: etiquetas, consumes: ['multipart/form-data'] },
      preHandler: [proteger({ modulo: 'cuentas-por-cobrar' }), limitarSubidas(app)],
      handler: controlador.subir,
    });
    app.get(`${RUTA}/:movimientoId/comprobante`, {
      schema: { tags: etiquetas, params: esquemaParamsMovimiento },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.movimientos.ver' }),
      handler: controlador.abrir,
    });
  };
}
