import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger, type MarcaDeSoporte } from '../../core/compartido/http/guardias.js';
import type { JornadasDeCuadrillaControlador } from './jornadas-de-cuadrilla.controlador.js';
import {
  esquemaAnulacionDeJornada,
  esquemaConsultaDeFuera,
  esquemaConsultaDeJornadas,
  esquemaConsultaDeSugeridas,
  esquemaCorreccionDeJornada,
  esquemaJornada,
  esquemaParamsJornada,
  esquemaReparto,
  esquemaRevisionDeAltas,
} from './jornadas-de-cuadrilla.esquemas-http.js';
import { limitarDuplicados } from './limite-de-duplicados.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/jornadas-de-cuadrilla';
const conId = { tags: etiquetas, params: esquemaParamsJornada };
const con = (accion: 'ver' | 'crear' | 'anular' | 'repartir', soporte?: MarcaDeSoporte) =>
  proteger({ permiso: `planilla.jornadas-de-cuadrilla.${accion}`, soporte });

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

/** Lo que se consulta antes de dar de alta a alguien al repartir. */
function rutasDeLasAltas(app: Aplicacion, controlador: JornadasDeCuadrillaControlador) {
  app.get(`${RUTA}/:jornadaId/datos-para-altas`, {
    schema: conId,
    preHandler: con('repartir'),
    handler: controlador.datosParaLasAltas,
  });
  app.get(`${RUTA}/:jornadaId/personas-fuera`, {
    schema: { ...conId, querystring: esquemaConsultaDeFuera },
    preHandler: con('repartir'),
    handler: controlador.fueraDeLaFecha,
  });
  // Busca en toda la empresa (CWE-204): solo quien puede dar de alta, y con límite por minuto.
  app.post(`${RUTA}/:jornadaId/posibles-duplicados`, {
    schema: { ...conId, body: esquemaRevisionDeAltas },
    preHandler: [
      con('repartir', 'consulta'),
      proteger({ permiso: 'planilla.trabajadores.crear', soporte: 'consulta' }),
      limitarDuplicados(app),
    ],
    handler: controlador.posiblesDuplicados,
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
    rutasDeLasAltas(app, controlador);
    rutasDeEscritura(app, controlador);
  };
}
