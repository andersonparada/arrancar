import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { MermasControlador } from './mermas.controlador.js';
import { esquemaMargen, esquemaMotivoDeMargen, esquemaParamsMargen } from './mermas.esquemas-http.js';

const tags = ['Inventarios'];
const RUTA = '/inventarios/mermas';

export function rutasMermas(controlador: MermasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'inventarios.mermas.ver' });
    const crear = proteger({ permiso: 'inventarios.mermas.crear' });
    app.get(RUTA, { schema: { tags }, preHandler: ver, handler: controlador.listar });
    app.post(RUTA, { schema: { tags, body: esquemaMargen }, preHandler: crear, handler: controlador.registrar });
    app.post(`${RUTA}/dictamenes`, {
      schema: { tags, consumes: ['multipart/form-data'] },
      preHandler: [crear, limitarSubidas(app)],
      handler: controlador.subirDictamen,
    });
    app.get(`${RUTA}/:margenId/dictamen`, {
      schema: { tags, params: esquemaParamsMargen },
      preHandler: ver,
      handler: controlador.abrirDictamen,
    });
    app.post(`${RUTA}/:margenId/anular`, {
      schema: { tags, params: esquemaParamsMargen, body: esquemaMotivoDeMargen },
      preHandler: proteger({ permiso: 'inventarios.mermas.anular' }),
      handler: controlador.anular,
    });
  };
}
