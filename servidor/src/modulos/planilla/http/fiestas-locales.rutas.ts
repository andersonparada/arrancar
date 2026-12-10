import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { FiestasLocalesControlador } from './fiestas-locales.controlador.js';
import { esquemaFiestaLocal, esquemaParamsFiestaLocal } from './fiestas-locales.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Planilla'];
const RUTA = '/planilla/fiestas-locales';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'fiestas-locales',
  permisos: { importar: 'planilla.fiestas-locales.importar', exportar: 'planilla.fiestas-locales.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsFiestaLocal };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: FiestasLocalesControlador) {
  const crear = proteger({ permiso: 'planilla.fiestas-locales.crear' });
  const editar = proteger({ permiso: 'planilla.fiestas-locales.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaFiestaLocal },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:fiestaLocalId`, {
    schema: { ...conId, body: esquemaFiestaLocal },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:fiestaLocalId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'planilla.fiestas-locales.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasFiestasLocales(
  controlador: FiestasLocalesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'planilla.fiestas-locales.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:fiestaLocalId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
