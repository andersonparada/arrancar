import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { OrdenesControlador } from './ordenes.controlador.js';
import {
  esquemaAnulacionDeOrden,
  esquemaFiltrosDeOrdenes,
  esquemaOrden,
  esquemaParamsOrden,
  esquemaPropuestaDeLote,
} from './ordenes.esquemas-http.js';

const etiquetas = ['Producción'];
const RUTA = '/produccion/ordenes';
const conId = { tags: etiquetas, params: esquemaParamsOrden };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Lo que pide la pantalla «Hice un lote»: basta el permiso de anotar, aunque no se vean las recetas. */
function rutasDeCaptura(app: Aplicacion, controlador: OrdenesControlador) {
  const crear = proteger({ permiso: 'produccion.ordenes.crear' });

  app.get(`${RUTA}/para-anotar`, { schema: { tags: etiquetas }, preHandler: crear, handler: controlador.paraAnotar });
  app.get(`${RUTA}/propuesta`, {
    schema: { tags: etiquetas, querystring: esquemaPropuestaDeLote },
    preHandler: crear,
    handler: controlador.proponer,
  });
}

export function rutasOrdenes(controlador: OrdenesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'produccion.ordenes.ver' });
    const crear = proteger({ permiso: 'produccion.ordenes.crear' });
    const anular = proteger({ permiso: 'produccion.ordenes.anular' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeOrdenes },
      preHandler: ver,
      handler: controlador.listar,
    });
    rutasDeCaptura(app, controlador);
    app.get(`${RUTA}/:ordenId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaOrden },
      preHandler: crear,
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:ordenId/anular`, {
      schema: { ...conId, body: esquemaAnulacionDeOrden },
      preHandler: anular,
      handler: controlador.anular,
    });
  };
}
