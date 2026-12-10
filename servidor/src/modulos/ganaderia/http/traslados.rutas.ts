import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { limitarSeries } from './limite-de-series.js';
import type { TrasladosControlador } from './traslados.controlador.js';
import {
  esquemaAnulacionDeTraslado,
  esquemaFiltroDeTraslados,
  esquemaParamsTraslado,
  esquemaTraslado,
} from './traslados.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/traslados';
const conId = { tags: etiquetas, params: esquemaParamsTraslado };

/** Trasladar es `.crear` y va en serie (con su límite de solicitudes); anular es `.anular`. */
export function rutasTraslados(controlador: TrasladosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.traslados.ver' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltroDeTraslados },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:trasladoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaTraslado },
      preHandler: [proteger({ permiso: 'ganaderia.traslados.crear' }), limitarSeries(app)],
      handler: controlador.trasladar,
    });
    app.post(`${RUTA}/:trasladoId/anulacion`, {
      schema: { ...conId, body: esquemaAnulacionDeTraslado },
      preHandler: proteger({ permiso: 'ganaderia.traslados.anular' }),
      handler: controlador.anular,
    });
  };
}
