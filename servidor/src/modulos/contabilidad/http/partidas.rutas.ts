import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PartidasControlador } from './partidas.controlador.js';
import {
  esquemaAnulacionDePartida,
  esquemaFiltroDePartidas,
  esquemaParamsDePartida,
  esquemaPartida,
  esquemaReversaDePartida,
} from './partidas.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/partidas';
const CON_ID = `${RUTA}/:partidaId`;

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Escribir, cambiar, eliminar, enviar y adjuntar el respaldo de un borrador: `partidas.crear`. */
function rutasDelBorrador(app: Aplicacion, controlador: PartidasControlador) {
  const crear = proteger({ permiso: 'contabilidad.partidas.crear' });
  app.post(RUTA, { schema: { tags: etiquetas, body: esquemaPartida }, preHandler: crear, handler: controlador.crear });
  app.put(CON_ID, {
    schema: { tags: etiquetas, params: esquemaParamsDePartida, body: esquemaPartida },
    preHandler: crear,
    handler: controlador.editar,
  });
  app.delete(CON_ID, {
    schema: { tags: etiquetas, params: esquemaParamsDePartida },
    preHandler: crear,
    handler: controlador.eliminar,
  });
  app.post(`${CON_ID}/enviar`, {
    schema: { tags: etiquetas, params: esquemaParamsDePartida },
    preHandler: crear,
    handler: controlador.enviar,
  });
  app.post(`${CON_ID}/respaldo`, {
    schema: { tags: etiquetas, params: esquemaParamsDePartida, consumes: ['multipart/form-data'] },
    preHandler: [crear, limitarSubidas(app)],
    handler: controlador.subirRespaldo,
  });
}

/** Aprobar, devolver, contabilizar, anular y reversar: cada una con su permiso. */
function rutasDeLasAcciones(app: Aplicacion, controlador: PartidasControlador) {
  const sinCuerpo = { tags: etiquetas, params: esquemaParamsDePartida };
  const con = (permiso: string) => proteger({ permiso: `contabilidad.partidas.${permiso}` });
  app.post(`${CON_ID}/aprobar`, { schema: sinCuerpo, preHandler: con('aprobar'), handler: controlador.aprobar });
  app.post(`${CON_ID}/devolver`, { schema: sinCuerpo, preHandler: con('aprobar'), handler: controlador.devolver });
  app.post(`${CON_ID}/contabilizar`, {
    schema: sinCuerpo,
    preHandler: con('contabilizar'),
    handler: controlador.contabilizar,
  });
  app.post(`${CON_ID}/anular`, {
    schema: { ...sinCuerpo, body: esquemaAnulacionDePartida },
    preHandler: con('anular'),
    handler: controlador.anular,
  });
  app.post(`${CON_ID}/reversar`, {
    schema: { ...sinCuerpo, body: esquemaReversaDePartida },
    preHandler: con('reversar'),
    handler: controlador.reversar,
  });
}

export function rutasPartidas(controlador: PartidasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'contabilidad.partidas.ver' });
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltroDePartidas },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(CON_ID, {
      schema: { tags: etiquetas, params: esquemaParamsDePartida },
      preHandler: ver,
      handler: controlador.obtener,
    });
    app.get(`${CON_ID}/respaldo`, {
      schema: { tags: etiquetas, params: esquemaParamsDePartida },
      preHandler: ver,
      handler: controlador.abrirRespaldo,
    });
    rutasDelBorrador(app, controlador);
    rutasDeLasAcciones(app, controlador);
  };
}
