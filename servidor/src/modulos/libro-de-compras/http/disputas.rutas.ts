import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DisputasControlador } from './disputas.controlador.js';
import {
  esquemaAclaracionDeDisputa,
  esquemaAperturaDeDisputa,
  esquemaParamsDeDisputa,
  esquemaRetiroDeDisputa,
} from './disputas.esquemas-http.js';

const tags = ['Libro de compras'];
const RUTA = '/libro-de-compras/documentos/:documentoId/disputa';

/** Abrir, retirar y aclarar la disputa de una anulación del emisor: todo exige `documentos.disputar`. */
export function rutasDeDisputas(controlador: DisputasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'libro-de-compras.documentos.disputar' });
    const params = esquemaParamsDeDisputa;
    app.post(RUTA, {
      schema: { tags, params, body: esquemaAperturaDeDisputa },
      preHandler,
      handler: controlador.abrir,
    });
    app.post(`${RUTA}/retirar`, {
      schema: { tags, params, body: esquemaRetiroDeDisputa },
      preHandler,
      handler: controlador.retirar,
    });
    app.post(`${RUTA}/aclarar`, {
      schema: { tags, params, body: esquemaAclaracionDeDisputa },
      preHandler,
      handler: controlador.aclarar,
    });
  };
}
