import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { PlantacionesControlador } from './plantaciones.controlador.js';
import {
  esquemaEdicionDePlantacion,
  esquemaFiltrosDePlantaciones,
  esquemaParamsPlantacion,
  esquemaPlantacion,
} from './plantaciones.esquemas-http.js';

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/plantaciones';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'plantaciones',
  permisos: { importar: 'cultivos.plantaciones.importar', exportar: 'cultivos.plantaciones.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsPlantacion };

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: PlantacionesControlador) {
  const crear = proteger({ permiso: 'cultivos.plantaciones.crear' });
  const editar = proteger({ permiso: 'cultivos.plantaciones.editar' });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaPlantacion },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:plantacionId`, {
    schema: { ...conId, body: esquemaEdicionDePlantacion },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:plantacionId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'cultivos.plantaciones.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasPlantaciones(
  controlador: PlantacionesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.plantaciones.ver' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDePlantaciones },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:plantacionId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
