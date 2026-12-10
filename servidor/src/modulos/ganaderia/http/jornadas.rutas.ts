import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { JornadasControlador } from './jornadas.controlador.js';
import { esquemaFiltroDeJornadas, esquemaJornada, esquemaParamsJornada } from './jornadas.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/jornadas';
const conId = { tags: etiquetas, params: esquemaParamsJornada };

/** Cerrar es `.editar`; eliminar exige `.eliminar` y, dentro del caso de uso, el de cada clase de evento que contiene. */
export function rutasJornadas(controlador: JornadasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.jornadas.ver' });
    const filtro = { tags: etiquetas, querystring: esquemaFiltroDeJornadas };

    app.get(RUTA, { schema: filtro, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:jornadaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaJornada },
      preHandler: proteger({ permiso: 'ganaderia.jornadas.crear' }),
      handler: controlador.crear,
    });
    app.post(`${RUTA}/:jornadaId/cierre`, {
      schema: conId,
      preHandler: proteger({ permiso: 'ganaderia.jornadas.editar' }),
      handler: controlador.cerrar,
    });
    app.delete(`${RUTA}/:jornadaId`, {
      schema: conId,
      preHandler: proteger({ permiso: 'ganaderia.jornadas.eliminar' }),
      handler: controlador.eliminar,
    });
  };
}
