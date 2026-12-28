import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaAnulacion } from './compras.esquemas-http.js';
import { esquemaParamsLote } from './lotes.esquemas-http.js';
import type { RegistrosDiariosControlador } from './registros-diarios.controlador.js';
import {
  esquemaFiltroDePostura,
  esquemaParamsRegistroDiario,
  esquemaRegistroDiario,
  esquemaResumenDelDia,
} from './registros-diarios.esquemas-http.js';

type App = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Ganadería'];
const DEL_LOTE = '/ganaderia/lotes/:loteId';

function rutasDeConsulta(app: App, controlador: RegistrosDiariosControlador): void {
  const ver = proteger({ permiso: 'ganaderia.registros-diarios.ver' });
  app.get(`${DEL_LOTE}/registros-diarios`, {
    schema: { tags, params: esquemaParamsLote },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get('/ganaderia/registros-diarios/resumen', {
    schema: { tags, querystring: esquemaResumenDelDia },
    preHandler: ver,
    handler: controlador.resumir,
  });
  app.get(`${DEL_LOTE}/postura`, {
    schema: { tags, params: esquemaParamsLote, querystring: esquemaFiltroDePostura },
    preHandler: ver,
    handler: controlador.postura,
  });
}

/** El registro del día de un lote y su postura. */
export function rutasRegistrosDiarios(controlador: RegistrosDiariosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    app.post(`${DEL_LOTE}/registros-diarios`, {
      schema: { tags, params: esquemaParamsLote, body: esquemaRegistroDiario },
      preHandler: proteger({ permiso: 'ganaderia.registros-diarios.crear' }),
      handler: controlador.registrar,
    });
    app.post('/ganaderia/registros-diarios/:registroId/anulacion', {
      schema: { tags, params: esquemaParamsRegistroDiario, body: esquemaAnulacion },
      preHandler: proteger({ permiso: 'ganaderia.registros-diarios.anular' }),
      handler: controlador.anular,
    });
  };
}
