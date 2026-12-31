import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { EntradasPorFacturarControlador } from './entradas-por-facturar.controlador.js';
import * as esquemas from './entradas-por-facturar.esquemas-http.js';
import { esquemaAnulacion, esquemaParamsDocumento } from './movimientos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Inventarios'];
const conId = { tags, params: esquemaParamsDocumento };
const RUTA = '/inventarios/entradas-por-facturar';
const de = (accion: string) => proteger({ permiso: `inventarios.entradas-por-facturar.${accion}` });

function rutasDeConsultar(app: Aplicacion, controlador: EntradasPorFacturarControlador) {
  app.get(RUTA, {
    schema: { tags, querystring: esquemas.esquemaFiltrosPorFacturar },
    preHandler: de('ver'),
    handler: controlador.listar,
  });
  app.get(`${RUTA}/opciones`, { schema: { tags }, preHandler: de('crear'), handler: controlador.opciones });
  app.get(`${RUTA}/proveedores-por-ligar`, {
    schema: { tags },
    preHandler: de('ligar'),
    handler: controlador.proveedoresPorLigar,
  });
  app.get(`${RUTA}/:documentoId`, { schema: conId, preHandler: de('ver'), handler: controlador.obtener });
  app.get(`${RUTA}/:documentoId/foto`, { schema: conId, preHandler: de('ver'), handler: controlador.abrirFoto });
}

/** Anotar, completar el precio (además pide ver costos, en el caso de uso) y la foto del vale. */
function rutasDeAnotar(app: Aplicacion, controlador: EntradasPorFacturarControlador) {
  app.post(RUTA, {
    schema: { tags, body: esquemas.esquemaEntradaPorFacturar },
    preHandler: de('crear'),
    handler: controlador.registrar,
  });
  app.put(`${RUTA}/:documentoId/precio`, {
    schema: { ...conId, body: esquemas.esquemaPrecio },
    preHandler: de('crear'),
    handler: controlador.completarPrecio,
  });
  app.post(`${RUTA}/:documentoId/foto`, {
    schema: { ...conId, querystring: esquemas.esquemaMotivoDeLaFoto, consumes: ['multipart/form-data'] },
    preHandler: [de('crear'), limitarSubidas(app)],
    handler: controlador.subirFoto,
  });
}

/** Devolver y anular; anular es de quien corrige recepciones. */
function rutasDeCorregir(app: Aplicacion, controlador: EntradasPorFacturarControlador) {
  app.post(`${RUTA}/:documentoId/devoluciones`, {
    schema: { ...conId, body: esquemas.esquemaDevolucionPorFacturar },
    preHandler: de('devolver'),
    handler: controlador.devolver,
  });
  const anular = proteger({ permiso: 'inventarios.recepciones.anular' });
  app.post(`${RUTA}/:documentoId/anular`, {
    schema: { ...conId, body: esquemaAnulacion },
    preHandler: anular,
    handler: controlador.anularEntrada,
  });
  app.post('/inventarios/devoluciones-por-facturar/:documentoId/anular', {
    schema: { ...conId, body: esquemaAnulacion },
    preHandler: anular,
    handler: controlador.anularDevolucion,
  });
}

export function rutasEntradasPorFacturar(controlador: EntradasPorFacturarControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsultar(app, controlador);
    rutasDeAnotar(app, controlador);
    rutasDeCorregir(app, controlador);
  };
}
