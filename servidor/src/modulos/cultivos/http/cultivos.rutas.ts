import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { CultivosControlador } from './cultivos.controlador.js';
import { esquemaCultivo, esquemaParamsCultivo } from './cultivos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/cultivos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'cultivos',
  permisos: { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsCultivo };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: CultivosControlador) {
  const crear = proteger({ permiso: 'cultivos.cultivos.crear' });
  const editar = proteger({ permiso: 'cultivos.cultivos.editar' });
  const eliminar = proteger({ permiso: 'cultivos.cultivos.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaCultivo },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:cultivoId`, {
    schema: { ...conId, body: esquemaCultivo },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:cultivoId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasCultivos(
  controlador: CultivosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.cultivos.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:cultivoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
