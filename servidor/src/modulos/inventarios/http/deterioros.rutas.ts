import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DeterioroControlador } from './deterioros.controlador.js';
import {
  esquemaAnulacionDeDeterioro,
  esquemaDeterioro,
  esquemaFiltrosDeDeterioros,
  esquemaParamsDeterioro,
} from './deterioros.esquemas-http.js';

const tags = ['Inventarios'];

export function rutasDeterioros(controlador: DeterioroControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/inventarios/deterioros', {
      schema: { tags, body: esquemaDeterioro },
      preHandler: proteger({ permiso: 'inventarios.deterioros.crear' }),
      handler: controlador.registrar,
    });
    app.post('/inventarios/deterioros/:deterioroId/anular', {
      schema: { tags, params: esquemaParamsDeterioro, body: esquemaAnulacionDeDeterioro },
      preHandler: proteger({ permiso: 'inventarios.deterioros.anular' }),
      handler: controlador.anular,
    });
    const ver = proteger({ permiso: 'inventarios.deterioros.ver' });
    app.get('/inventarios/deterioros', {
      schema: { tags, querystring: esquemaFiltrosDeDeterioros },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/inventarios/deterioros/:deterioroId', {
      schema: { tags, params: esquemaParamsDeterioro },
      preHandler: ver,
      handler: controlador.obtener,
    });
  };
}
