import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ConteosControlador } from './conteos.controlador.js';
import {
  esquemaCierreDeConteo,
  esquemaConteo,
  esquemaConteoDeArticulo,
  esquemaFiltrosDeConteos,
  esquemaMotivoDeConteo,
  esquemaParamsConteo,
} from './conteos.esquemas-http.js';

const tags = ['Inventarios'];
const conId = { tags, params: esquemaParamsConteo };
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Abrir, contar, cerrar y anular: cada acción con su permiso. */
function rutasDeLasAcciones(app: Aplicacion, controlador: ConteosControlador) {
  app.post('/inventarios/conteos', {
    schema: { tags, body: esquemaConteo },
    preHandler: proteger({ permiso: 'inventarios.conteos.crear' }),
    handler: controlador.abrir,
  });
  app.post('/inventarios/conteos/:conteoId/contar', {
    schema: { ...conId, body: esquemaConteoDeArticulo },
    preHandler: proteger({ permiso: 'inventarios.conteos.contar' }),
    handler: controlador.contar,
  });
  app.post('/inventarios/conteos/:conteoId/cerrar', {
    schema: { ...conId, body: esquemaCierreDeConteo },
    preHandler: proteger({ permiso: 'inventarios.conteos.cerrar' }),
    handler: controlador.cerrar,
  });
  app.post('/inventarios/conteos/:conteoId/anular', {
    schema: { ...conId, body: esquemaMotivoDeConteo },
    preHandler: proteger({ permiso: 'inventarios.conteos.anular' }),
    handler: controlador.anular,
  });
}

export function rutasConteos(controlador: ConteosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLasAcciones(app, controlador);
    const ver = proteger({ permiso: 'inventarios.conteos.ver' });
    app.get('/inventarios/conteos', {
      schema: { tags, querystring: esquemaFiltrosDeConteos },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/inventarios/conteos/:conteoId', { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.get('/inventarios/conteos/:conteoId/acta', { schema: conId, preHandler: ver, handler: controlador.acta });
  };
}
