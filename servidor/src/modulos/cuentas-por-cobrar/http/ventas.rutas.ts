import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { VentasControlador } from './ventas.controlador.js';
import {
  esquemaAnularVenta,
  esquemaParamsMostrador,
  esquemaParamsVenta,
  esquemaRegistrarVenta,
} from './ventas.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}` });

/** El acta o la denuncia de una merma se sube antes de anular (VCJ-4j). */
function rutaDelSoporte(app: Parameters<FastifyPluginAsyncZod>[0], controlador: VentasControlador): void {
  app.post(`${RUTA}/soportes-de-merma`, {
    schema: { tags: etiquetas, consumes: ['multipart/form-data'] },
    preHandler: [permiso('anular'), limitarSubidas(app)],
    handler: controlador.subirSoporte,
  });
}

/**
 * Registrar, ver y anular ventas. Cada ruta exige el permiso de su acción; el caso de uso pide además los que dependen
 * de la caja, la forma y la fecha, y la segunda persona al anular.
 */
export function rutasVentas(controlador: VentasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaRegistrarVenta },
      preHandler: permiso('crear'),
      handler: controlador.registrar,
    });
    app.get('/cuentas-por-cobrar/mostrador/:cajaId/existencias', {
      schema: { tags: etiquetas, params: esquemaParamsMostrador },
      preHandler: permiso('crear'),
      handler: controlador.existencias,
    });
    rutaDelSoporte(app, controlador);
    app.get(`${RUTA}/:ventaId`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
    app.post(`${RUTA}/:ventaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaAnularVenta },
      preHandler: permiso('anular'),
      handler: controlador.anular,
    });
  };
}
