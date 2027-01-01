import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { LigasControlador } from './ligas.controlador.js';
import * as esquemas from './ligas.esquemas-http.js';
import { esquemaAnulacion, esquemaParamsDocumento } from './movimientos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Inventarios'];
const RUTA = '/inventarios/entradas-por-facturar';
const de = (accion: string) => proteger({ permiso: `inventarios.entradas-por-facturar.${accion}` });

function rutasDeLigar(app: Aplicacion, controlador: LigasControlador) {
  app.get(`${RUTA}/para-ligar`, {
    schema: { tags, querystring: esquemas.esquemaParaLigar },
    preHandler: de('ligar'),
    handler: controlador.paraLigar,
  });
  app.post(`${RUTA}/ligas`, {
    schema: { tags, body: esquemas.esquemaLiga, querystring: esquemas.esquemaEnsayo },
    preHandler: de('ligar'),
    handler: controlador.ligar,
  });
  app.post(`${RUTA}/ligas/:ligaId/anular`, {
    schema: { tags, params: esquemas.esquemaParamsLiga, body: esquemaAnulacion },
    preHandler: de('ligar'),
    handler: controlador.desligar,
  });
  app.get(`${RUTA}/:documentoId/sin-factura`, {
    schema: { tags, params: esquemaParamsDocumento, querystring: esquemas.esquemaSinFactura },
    preHandler: de('crear'),
    handler: controlador.sinFactura,
  });
}

function rutasDeBajas(app: Aplicacion, controlador: LigasControlador) {
  app.post(`${RUTA}/:documentoId/bajas`, {
    schema: { tags, params: esquemaParamsDocumento, body: esquemas.esquemaBaja },
    preHandler: de('dar-de-baja'),
    handler: controlador.darDeBaja,
  });
  app.post(`${RUTA}/bajas/:bajaId/anular`, {
    schema: { tags, params: esquemas.esquemaParamsBaja, body: esquemaAnulacion },
    preHandler: de('dar-de-baja'),
    handler: controlador.deshacerBaja,
  });
}

export function rutasLigas(controlador: LigasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLigar(app, controlador);
    rutasDeBajas(app, controlador);
  };
}
