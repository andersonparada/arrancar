import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { JornadasDeCuadrillaControlador } from './jornadas-de-cuadrilla.controlador.js';
import {
  esquemaAnulacionDeJornada,
  esquemaConsultaDeJornadas,
  esquemaConsultaDeSugeridas,
  esquemaCorreccionDeJornada,
  esquemaJornada,
  esquemaParamsJornada,
  esquemaReparto,
} from './jornadas-de-cuadrilla.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/jornadas-de-cuadrilla';
const conId = { tags: etiquetas, params: esquemaParamsJornada };
const con = (accion: 'ver' | 'crear' | 'anular' | 'repartir') =>
  proteger({ permiso: `planilla.jornadas-de-cuadrilla.${accion}` });

function rutasDeConsulta(app: Aplicacion, controlador: JornadasDeCuadrillaControlador) {
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaConsultaDeJornadas },
    preHandler: con('ver'),
    handler: controlador.listar,
  });
  app.get(`${RUTA}/opciones`, { schema: { tags: etiquetas }, preHandler: con('crear'), handler: controlador.opciones });
  app.get(`${RUTA}/:jornadaId`, { schema: conId, preHandler: con('ver'), handler: controlador.obtener });
  app.get(`${RUTA}/:jornadaId/personas-sugeridas`, {
    schema: { ...conId, querystring: esquemaConsultaDeSugeridas },
    preHandler: con('repartir'),
    handler: controlador.sugerir,
  });
}

function rutasDeEscritura(app: Aplicacion, controlador: JornadasDeCuadrillaControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaJornada },
    preHandler: con('crear'),
    handler: controlador.registrar,
  });
  app.post(`${RUTA}/:jornadaId/corregir`, {
    schema: { ...conId, body: esquemaCorreccionDeJornada },
    preHandler: [con('crear'), con('anular')],
    handler: controlador.corregir,
  });
  app.post(`${RUTA}/:jornadaId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDeJornada },
    preHandler: con('anular'),
    handler: controlador.anular,
  });
  app.put(`${RUTA}/:jornadaId/reparto`, {
    schema: { ...conId, body: esquemaReparto },
    preHandler: con('repartir'),
    handler: controlador.repartir,
  });
}

export function rutasJornadasDeCuadrilla(controlador: JornadasDeCuadrillaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    rutasDeEscritura(app, controlador);
  };
}
