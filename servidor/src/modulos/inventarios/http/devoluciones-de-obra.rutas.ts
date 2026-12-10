import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DevolucionesDeObraControlador } from './devoluciones-de-obra.controlador.js';
import { esquemaDevolucionDeObra } from './devoluciones-de-obra.esquemas-http.js';
import { esquemaAnulacion, esquemaParamsDocumento } from './movimientos.esquemas-http.js';

const tags = ['Inventarios'];

/** Registrar y anular la devolución de una salida a obra, cada una con su permiso. */
export function rutasDevolucionesDeObra(controlador: DevolucionesDeObraControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/inventarios/devoluciones-de-obra', {
      schema: { tags, body: esquemaDevolucionDeObra },
      preHandler: proteger({ permiso: 'inventarios.devoluciones-de-obra.crear' }),
      handler: controlador.registrar,
    });
    app.post('/inventarios/devoluciones-de-obra/:documentoId/anular', {
      schema: { tags, params: esquemaParamsDocumento, body: esquemaAnulacion },
      preHandler: proteger({ permiso: 'inventarios.devoluciones-de-obra.anular' }),
      handler: controlador.anular,
    });
  };
}
