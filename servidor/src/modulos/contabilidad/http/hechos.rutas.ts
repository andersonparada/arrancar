import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { HechosControlador } from './hechos.controlador.js';
import { esquemaFiltroDeHechos, esquemaParametrosDeHecho, esquemaResolucion } from './hechos.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/hechos';

export function rutasHechos(controlador: HechosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltroDeHechos },
      preHandler: proteger({ permiso: 'contabilidad.hechos.ver' }),
      handler: controlador.listar,
    });
    app.post(`${RUTA}/reprocesar`, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'contabilidad.hechos.reprocesar' }),
      handler: controlador.reprocesar,
    });
    app.post(`${RUTA}/:eventoId/resolver`, {
      schema: { tags: etiquetas, params: esquemaParametrosDeHecho, body: esquemaResolucion },
      preHandler: proteger({ permiso: 'contabilidad.hechos.resolver' }),
      handler: controlador.resolver,
    });
  };
}
