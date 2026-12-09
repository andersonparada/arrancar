import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { limitarSeries } from './limite-de-series.js';
import type { LotesControlador } from './lotes.controlador.js';
import {
  esquemaAnimalesEnLote,
  esquemaCierreDeLote,
  esquemaEdicionDeLote,
  esquemaFiltroDeLotes,
  esquemaLote,
  esquemaParamsLote,
} from './lotes.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/lotes';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'lotes',
  permisos: { importar: 'ganaderia.lotes.importar', exportar: 'ganaderia.lotes.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsLote };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: LotesControlador) {
  const editar = proteger({ permiso: 'ganaderia.lotes.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaLote },
    preHandler: proteger({ permiso: 'ganaderia.lotes.crear' }),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:loteId`, {
    schema: { ...conId, body: esquemaEdicionDeLote },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:loteId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'ganaderia.lotes.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Cerrar, reabrir, agregar y sacar animales son `.editar`; agregar y sacar van en serie y tienen su límite. */
function rutasDeManejo(app: Aplicacion, controlador: LotesControlador) {
  const editar = proteger({ permiso: 'ganaderia.lotes.editar' });
  const enSerie = [editar, limitarSeries(app)];

  app.post(`${RUTA}/:loteId/cierre`, {
    schema: { ...conId, body: esquemaCierreDeLote },
    preHandler: editar,
    handler: controlador.cerrar,
  });
  app.post(`${RUTA}/:loteId/reapertura`, { schema: conId, preHandler: editar, handler: controlador.reabrir });
  app.post(`${RUTA}/:loteId/animales`, {
    schema: { ...conId, body: esquemaAnimalesEnLote },
    preHandler: enSerie,
    handler: controlador.agregarAnimales,
  });
  app.post(`${RUTA}/:loteId/animales/salidas`, {
    schema: { ...conId, body: esquemaAnimalesEnLote },
    preHandler: enSerie,
    handler: controlador.sacarAnimales,
  });
}

export function rutasLotes(
  controlador: LotesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.lotes.ver' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltroDeLotes },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:loteId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeManejo(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
