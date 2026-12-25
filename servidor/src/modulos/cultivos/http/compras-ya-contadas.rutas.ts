import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ComprasYaContadasControlador } from './compras-ya-contadas.controlador.js';
import {
  esquemaCompraYaContada,
  esquemaDeshacerYaContada,
  esquemaFiltrosDeYaContadas,
  esquemaParamsDeLinea,
  esquemaParamsYaContada,
} from './compras-ya-contadas.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/compras-ya-contadas';

/**
 * «Ya está contado» (CU-5g) usa los permisos de las asignaciones; además, el caso de uso exige `costos.ver` y, para
 * marcar, el `.ver` del Libro de compras.
 */
export function rutasComprasYaContadas(controlador: ComprasYaContadasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeYaContadas },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.ver' }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/opciones/:lineaId`, {
      schema: { tags: etiquetas, params: esquemaParamsDeLinea },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.crear' }),
      handler: controlador.opciones,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaCompraYaContada },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.crear' }),
      handler: controlador.marcar,
    });
    app.post(`${RUTA}/:compraYaContadaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsYaContada, body: esquemaDeshacerYaContada },
      preHandler: proteger({ permiso: 'cultivos.asignaciones.anular' }),
      handler: controlador.deshacer,
    });
  };
}
