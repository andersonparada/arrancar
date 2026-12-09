import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { RubrosControlador } from './rubros.controlador.js';
import { esquemaRubro, esquemaParamsRubro } from './rubros.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/rubros';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'rubros',
  permisos: { importar: 'cultivos.rubros.importar', exportar: 'cultivos.rubros.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsRubro };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: RubrosControlador) {
  const crear = proteger({ permiso: 'cultivos.rubros.crear' });
  const editar = proteger({ permiso: 'cultivos.rubros.editar' });
  const eliminar = proteger({ permiso: 'cultivos.rubros.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaRubro },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:rubroId`, {
    schema: { ...conId, body: esquemaRubro },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:rubroId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasRubros(
  controlador: RubrosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.rubros.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:rubroId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
