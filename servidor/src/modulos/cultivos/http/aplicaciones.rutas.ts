import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AplicacionesControlador } from './aplicaciones.controlador.js';
import {
  esquemaAnulacionDeAplicacion,
  esquemaAplicacion,
  esquemaFiltrosDeAplicaciones,
  esquemaParamsAplicacion,
} from './aplicaciones.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/aplicaciones';

/** Las aplicaciones de insumos: salen de una bodega de Inventarios y cargan su costo al ciclo. */
export function rutasAplicaciones(controlador: AplicacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeAplicaciones },
      preHandler: proteger({ permiso: 'cultivos.aplicaciones.ver' }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:aplicacionId`, {
      schema: { tags: etiquetas, params: esquemaParamsAplicacion },
      preHandler: proteger({ permiso: 'cultivos.aplicaciones.ver' }),
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaAplicacion },
      preHandler: proteger({ permiso: 'cultivos.aplicaciones.crear' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:aplicacionId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsAplicacion, body: esquemaAnulacionDeAplicacion },
      preHandler: proteger({ permiso: 'cultivos.aplicaciones.anular' }),
      handler: controlador.anular,
    });
  };
}
