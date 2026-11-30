import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { limitarImportaciones } from '../../core/intercambio/http/limite-de-importaciones.js';
import type { DteEmitidosControlador } from './dte-emitidos.controlador.js';
import {
  esquemaCompletarDteEmitidos,
  esquemaDescartarDteEmitidos,
  esquemaFiltroDeDteEmitidos,
  esquemaParamsDeDte,
  esquemaRegistrarDteEmitidos,
} from './dte-emitidos.esquemas-http.js';
import { limitarRegistrosDeDte } from './limite-de-registros-de-dte.js';

const tags = ['Libro de ventas'];
const RUTA = '/libro-de-ventas/dte-emitidos';

type App = Parameters<FastifyPluginAsyncZod>[0];

/** Ver, subir y completar la bandeja: `documentos.importar`. */
function rutasDeLaBandeja(app: App, controlador: DteEmitidosControlador): void {
  const importar = proteger({ permiso: 'libro-de-ventas.documentos.importar' });
  app.get(RUTA, {
    schema: { tags, querystring: esquemaFiltroDeDteEmitidos },
    preHandler: importar,
    handler: controlador.listar,
  });
  app.patch(RUTA, {
    schema: { tags, body: esquemaCompletarDteEmitidos },
    preHandler: importar,
    handler: controlador.completar,
  });
  app.post(`${RUTA}/importar`, {
    schema: { tags },
    preHandler: [importar, limitarImportaciones(app)],
    handler: controlador.importar,
  });
}

/** Registrar lo de la bandeja es registrar documentos: `documentos.crear`. */
function rutasDeRegistro(app: App, controlador: DteEmitidosControlador): void {
  app.post(`${RUTA}/registrar`, {
    schema: { tags, body: esquemaRegistrarDteEmitidos },
    preHandler: [proteger({ permiso: 'libro-de-ventas.documentos.crear' }), limitarRegistrosDeDte(app)],
    handler: controlador.registrar,
  });
}

/** Descartar y restaurar tienen su propio permiso: `dte-emitidos.descartar`. */
function rutasDeDescarte(app: App, controlador: DteEmitidosControlador): void {
  const descartar = proteger({ permiso: 'libro-de-ventas.dte-emitidos.descartar' });
  app.post(`${RUTA}/descartar`, {
    schema: { tags, body: esquemaDescartarDteEmitidos },
    preHandler: descartar,
    handler: controlador.descartar,
  });
  app.post(`${RUTA}/:dteId/restaurar`, {
    schema: { tags, params: esquemaParamsDeDte },
    preHandler: descartar,
    handler: controlador.restaurar,
  });
}

/** La bandeja de DTE emitidos de la SAT; cada grupo de rutas exige su permiso (el servidor valida siempre). */
export function rutasDeDteEmitidos(controlador: DteEmitidosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLaBandeja(app, controlador);
    rutasDeRegistro(app, controlador);
    rutasDeDescarte(app, controlador);
  };
}
