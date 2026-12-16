import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CosechasControlador } from './cosechas.controlador.js';
import {
  esquemaAnulacionDeCosecha,
  esquemaCosecha,
  esquemaFiltrosDeCosechas,
  esquemaParamsCosecha,
} from './cosechas.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/cosechas';

/** Las cosechas: entran a una bodega de Inventarios al costo provisional del ciclo y le restan su costo. */
export function rutasCosechas(controlador: CosechasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeCosechas },
      preHandler: proteger({ permiso: 'cultivos.cosechas.ver' }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:cosechaId`, {
      schema: { tags: etiquetas, params: esquemaParamsCosecha },
      preHandler: proteger({ permiso: 'cultivos.cosechas.ver' }),
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaCosecha },
      preHandler: proteger({ permiso: 'cultivos.cosechas.crear' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:cosechaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsCosecha, body: esquemaAnulacionDeCosecha },
      preHandler: proteger({ permiso: 'cultivos.cosechas.anular' }),
      handler: controlador.anular,
    });
  };
}
