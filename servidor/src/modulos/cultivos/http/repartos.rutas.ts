import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { RepartosControlador } from './repartos.controlador.js';
import {
  esquemaAnulacionDeReparto,
  esquemaFiltrosDeRepartos,
  esquemaParamsReparto,
  esquemaPropuestaDeReparto,
  esquemaReparto,
} from './repartos.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/repartos';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: Aplicacion, controlador: RepartosControlador) {
  const ver = proteger({ permiso: 'cultivos.repartos.ver' });
  app.get(`${RUTA}/propuesta`, {
    schema: { tags: etiquetas, querystring: esquemaPropuestaDeReparto },
    preHandler: ver,
    handler: controlador.proponer,
  });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeRepartos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:repartoId`, {
    schema: { tags: etiquetas, params: esquemaParamsReparto },
    preHandler: ver,
    handler: controlador.obtener,
  });
}

/**
 * Los repartos son dinero: además del permiso de cada ruta, el caso de uso exige `costos.ver` (S-2, porque `proteger`
 * admite un solo permiso).
 */
export function rutasRepartos(controlador: RepartosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaReparto },
      preHandler: proteger({ permiso: 'cultivos.repartos.crear' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:repartoId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsReparto, body: esquemaAnulacionDeReparto },
      preHandler: proteger({ permiso: 'cultivos.repartos.anular' }),
      handler: controlador.anular,
    });
  };
}
