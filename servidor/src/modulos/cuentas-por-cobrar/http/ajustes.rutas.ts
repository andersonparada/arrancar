import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AjustesControlador } from './ajustes.controlador.js';
import {
  esquemaMotivo,
  esquemaParamsDeDocumentoAjustado,
  esquemaParamsDeId,
  esquemaRegistrarAjuste,
} from './saldos.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Las diferencias menores: verlas, registrarlas y anularlas. */
export function rutasDeAjustes(controlador: AjustesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/documentos/:documentoId/ajustes', {
      schema: { tags, params: esquemaParamsDeDocumentoAjustado },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.documentos.ver' }),
      handler: controlador.listar,
    });
    app.post('/cuentas-por-cobrar/ajustes', {
      schema: { tags, body: esquemaRegistrarAjuste },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ajustes.crear' }),
      handler: controlador.registrar,
    });
    app.post('/cuentas-por-cobrar/ajustes/:id/anular', {
      schema: { tags, params: esquemaParamsDeId, body: esquemaMotivo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ajustes.anular' }),
      handler: controlador.anular,
    });
  };
}
