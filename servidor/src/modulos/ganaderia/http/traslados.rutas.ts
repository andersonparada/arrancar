import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeDocumentosDe } from './documentos-de-respaldo.rutas.js';
import type { DocumentosDeRespaldoControlador } from './documentos-de-respaldo.controlador.js';
import { limitarSeries } from './limite-de-series.js';
import type { TrasladosControlador } from './traslados.controlador.js';
import {
  esquemaAnulacionDeTraslado,
  esquemaFiltroDeTraslados,
  esquemaParamsTraslado,
  esquemaTraslado,
} from './traslados.esquemas-http.js';

type App = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/traslados';
const conId = { tags: etiquetas, params: esquemaParamsTraslado };

function rutasDeLecturaYAlta(app: App, controlador: TrasladosControlador) {
  const ver = proteger({ permiso: 'ganaderia.traslados.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeTraslados },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:trasladoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaTraslado },
    preHandler: [proteger({ permiso: 'ganaderia.traslados.crear' }), limitarSeries(app)],
    handler: controlador.trasladar,
  });
}

/** Trasladar es `.crear` y va en serie (con su límite de solicitudes); anular es `.anular`; sus documentos (la guía de movilización) se leen con `.ver` y se agregan o quitan con `.crear`. */
export function rutasTraslados(
  controlador: TrasladosControlador,
  documentos: DocumentosDeRespaldoControlador,
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLecturaYAlta(app, controlador);
    app.post(`${RUTA}/:trasladoId/anulacion`, {
      schema: { ...conId, body: esquemaAnulacionDeTraslado },
      preHandler: proteger({ permiso: 'ganaderia.traslados.anular' }),
      handler: controlador.anular,
    });
    rutasDeDocumentosDe(app, documentos, {
      ruta: `${RUTA}/:trasladoId`,
      tipo: 'traslado',
      ver: 'ganaderia.traslados.ver',
      escribir: 'ganaderia.traslados.crear',
    });
  };
}
