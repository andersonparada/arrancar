import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CorreccionesControlador } from './correcciones.controlador.js';
import {
  esquemaAprobacionDeCorreccion,
  esquemaFiltrosDeCorrecciones,
  esquemaMotivoDeCorreccion,
  esquemaParamsCorreccion,
  esquemaParamsLoteACorregir,
  esquemaSolicitudDeCorreccion,
} from './correcciones.esquemas-http.js';

const tags = ['Producción'];
const RUTA = '/produccion/correcciones';
const conId = { tags, params: esquemaParamsCorreccion };
const conMotivo = { ...conId, body: esquemaMotivoDeCorreccion };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const puede = (accion: 'ver' | 'crear' | 'aprobar') =>
  proteger({ permiso: `produccion.correcciones-de-peso.${accion}` });

function rutasDeLaBoleta(app: Aplicacion, controlador: CorreccionesControlador) {
  app.post(`${RUTA}/:correccionId/boleta`, {
    schema: { ...conId, consumes: ['multipart/form-data'] },
    preHandler: [puede('crear'), limitarSubidas(app)],
    handler: controlador.subirBoleta,
  });
  app.get(`${RUTA}/:correccionId/boleta`, {
    schema: conId,
    preHandler: puede('ver'),
    handler: controlador.abrirBoleta,
  });
}

function rutasDeResolucion(app: Aplicacion, controlador: CorreccionesControlador) {
  app.post(`${RUTA}/:correccionId/aprobar`, {
    schema: { ...conId, body: esquemaAprobacionDeCorreccion },
    preHandler: puede('aprobar'),
    handler: controlador.aprobar,
  });
  app.post(`${RUTA}/:correccionId/rechazar`, {
    schema: conMotivo,
    preHandler: puede('aprobar'),
    handler: controlador.rechazar,
  });
  app.post(`${RUTA}/:correccionId/retirar`, {
    schema: conMotivo,
    preHandler: puede('crear'),
    handler: controlador.retirar,
  });
}

function rutasDelLote(app: Aplicacion, controlador: CorreccionesControlador) {
  const delLote = { tags, params: esquemaParamsLoteACorregir };
  app.get('/produccion/ordenes/:ordenId/correcciones/posibilidad', {
    schema: delLote,
    preHandler: puede('crear'),
    handler: controlador.posibilidad,
  });
  app.post('/produccion/ordenes/:ordenId/correcciones', {
    schema: { ...delLote, body: esquemaSolicitudDeCorreccion },
    preHandler: puede('crear'),
    handler: controlador.pedir,
  });
}

export function rutasCorrecciones(controlador: CorreccionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaFiltrosDeCorrecciones },
      preHandler: puede('ver'),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:correccionId`, { schema: conId, preHandler: puede('ver'), handler: controlador.obtener });
    rutasDelLote(app, controlador);
    rutasDeResolucion(app, controlador);
    rutasDeLaBoleta(app, controlador);
  };
}
