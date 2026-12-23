import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { BandejaControlador } from './bandeja.controlador.js';
import {
  esquemaCapitalizacion,
  esquemaCompletarDescarte,
  esquemaDescarte,
  esquemaParamsDescarte,
  esquemaFiltrosDeBandeja,
  esquemaFiltrosDeDescartadas,
  esquemaParamsLinea,
} from './bandeja.esquemas-http.js';

const etiquetas = ['Activos fijos'];
const RUTA = '/activos-fijos/bandeja';

/** La bandeja «Por capitalizar»: cada acción exige su propio permiso. */
export function rutasBandeja(controlador: BandejaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const descartar = proteger({ permiso: 'activos-fijos.bandeja.descartar' });
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeBandeja },
      preHandler: proteger({ permiso: 'activos-fijos.bandeja.ver' }),
      handler: controlador.listar,
    });
    rutaDeCapitalizar(app, controlador);
    rutasDeSalidas(app, controlador);
    app.post(`${RUTA}/:lineaId/descartar`, {
      schema: { tags: etiquetas, params: esquemaParamsLinea, body: esquemaDescarte },
      preHandler: descartar,
      handler: controlador.descartar,
    });
    app.post(`${RUTA}/:lineaId/devolver`, {
      schema: { tags: etiquetas, params: esquemaParamsLinea },
      preHandler: descartar,
      handler: controlador.devolver,
    });
  };
}

function rutaDeCapitalizar(app: Parameters<FastifyPluginAsyncZod>[0], controlador: BandejaControlador): void {
  app.post(`${RUTA}/capitalizar`, {
    schema: { tags: etiquetas, body: esquemaCapitalizacion },
    preHandler: proteger({ permiso: 'activos-fijos.costos.crear' }),
    handler: controlador.capitalizar,
  });
}

/** Lo que pide un descarte, lo descartado (AF-3d) y las salidas a las que les falta algo (CT-ORI-g). */
function rutasDeSalidas(app: Parameters<FastifyPluginAsyncZod>[0], controlador: BandejaControlador): void {
  const ver = proteger({ permiso: 'activos-fijos.bandeja.ver' });
  app.get(`${RUTA}/:lineaId/propuesta-de-gasto`, {
    schema: { tags: etiquetas, params: esquemaParamsLinea },
    preHandler: ver,
    handler: controlador.proponerGasto,
  });
  app.get(`${RUTA}/descartadas`, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeDescartadas },
    preHandler: ver,
    handler: controlador.descartadas,
  });
  app.get(`${RUTA}/por-completar`, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.porCompletar });
  app.post(`${RUTA}/descartes/:descarteId/completar`, {
    schema: { tags: etiquetas, params: esquemaParamsDescarte, body: esquemaCompletarDescarte },
    preHandler: proteger({ permiso: 'activos-fijos.bandeja.descartar' }),
    handler: controlador.completar,
  });
}
