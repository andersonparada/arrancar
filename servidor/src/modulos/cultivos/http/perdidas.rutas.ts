import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PerdidasControlador } from './perdidas.controlador.js';
import {
  esquemaAnulacionDePerdida,
  esquemaFiltrosDePerdidas,
  esquemaParamsPerdida,
  esquemaPerdida,
} from './perdidas.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/perdidas';

/** Las pérdidas del cultivo en pie: dan de baja parte del costo del ciclo a gasto. El acta llega en CU-AR. */
export function rutasPerdidas(controlador: PerdidasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDePerdidas },
      preHandler: proteger({ permiso: 'cultivos.perdidas.ver' }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:perdidaId`, {
      schema: { tags: etiquetas, params: esquemaParamsPerdida },
      preHandler: proteger({ permiso: 'cultivos.perdidas.ver' }),
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaPerdida },
      preHandler: proteger({ permiso: 'cultivos.perdidas.crear' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:perdidaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsPerdida, body: esquemaAnulacionDePerdida },
      preHandler: proteger({ permiso: 'cultivos.perdidas.anular' }),
      handler: controlador.anular,
    });
  };
}
