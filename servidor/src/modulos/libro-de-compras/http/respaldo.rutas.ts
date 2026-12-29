import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsDeDocumento } from './documentos.bajas.esquemas-http.js';
import type { RespaldoControlador } from './respaldo.controlador.js';
import { esquemaEnsayoDeFactura, esquemaFacturaDeRecibo } from './respaldo.esquemas-http.js';

/** «Ya me dieron la factura»: el ensayo (`?ensayo=true`) y el registro exigen el mismo permiso. */
export function rutasDeRespaldo(controlador: RespaldoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/libro-de-compras/documentos/:documentoId/factura', {
      schema: {
        tags: ['Libro de compras'],
        params: esquemaParamsDeDocumento,
        querystring: esquemaEnsayoDeFactura,
        body: esquemaFacturaDeRecibo,
      },
      preHandler: proteger({ permiso: 'libro-de-compras.documentos.respaldar' }),
      handler: controlador.anotar,
    });
  };
}
