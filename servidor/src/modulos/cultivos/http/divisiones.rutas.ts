import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DivisionesControlador } from './divisiones.controlador.js';
import {
  esquemaAnulacionDeDivision,
  esquemaDivision,
  esquemaFiltrosDeDivisiones,
  esquemaParamsDeCicloADividir,
  esquemaParamsDivision,
} from './divisiones.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/divisiones';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLectura(app: Aplicacion, controlador: DivisionesControlador) {
  const ver = proteger({ permiso: 'cultivos.ciclos.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeDivisiones },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:divisionId`, {
    schema: { tags: etiquetas, params: esquemaParamsDivision },
    preHandler: ver,
    handler: controlador.obtener,
  });
}

/**
 * Las divisiones de ciclo mueven dinero: además del permiso de cada ruta, el caso de uso exige `costos.ver` (S-2, porque
 * `proteger` admite un solo permiso). Dividir y deshacer exigen `cultivos.ciclos.dividir`.
 */
export function rutasDivisiones(controlador: DivisionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const dividir = proteger({ permiso: 'cultivos.ciclos.dividir' });
    rutasDeLectura(app, controlador);
    app.post('/cultivos/ciclos/:cicloId/dividir', {
      schema: { tags: etiquetas, params: esquemaParamsDeCicloADividir, body: esquemaDivision },
      preHandler: dividir,
      handler: controlador.dividir,
    });
    app.post(`${RUTA}/:divisionId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsDivision, body: esquemaAnulacionDeDivision },
      preHandler: dividir,
      handler: controlador.anular,
    });
  };
}
