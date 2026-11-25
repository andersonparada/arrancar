import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CuotasControlador } from './cuotas.controlador.js';
import {
  esquemaFiltrosDeCuotas,
  esquemaMarcaDeCuota,
  esquemaOmisionDeCuota,
  esquemaParamsCuota,
} from './cuotas.esquemas-http.js';

const etiquetas = ['Parcelas'];
const RUTA = '/parcelas/rentas';
const conId = { tags: etiquetas, params: esquemaParamsCuota };

/** Las cuotas de renta: la lista con `rentas.ver` y las tres acciones con `rentas.marcar`. */
export function rutasCuotas(controlador: CuotasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const marcar = proteger({ permiso: 'parcelas.rentas.marcar' });
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeCuotas },
      preHandler: proteger({ permiso: 'parcelas.rentas.ver' }),
      handler: controlador.listar,
    });
    app.post(`${RUTA}/:cuotaId/marcar`, {
      schema: { ...conId, body: esquemaMarcaDeCuota },
      preHandler: marcar,
      handler: controlador.marcar,
    });
    app.post(`${RUTA}/:cuotaId/desmarcar`, { schema: conId, preHandler: marcar, handler: controlador.desmarcar });
    app.post(`${RUTA}/:cuotaId/omitir`, {
      schema: { ...conId, body: esquemaOmisionDeCuota },
      preHandler: marcar,
      handler: controlador.omitir,
    });
  };
}
