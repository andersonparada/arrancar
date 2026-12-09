import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { DestinosControlador } from './destinos.controlador.js';
import { esquemaDestino, esquemaParamsDestino } from './destinos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/destinos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'destinos',
  permisos: { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsDestino };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: DestinosControlador) {
  const crear = proteger({ permiso: 'cultivos.cultivos.crear' });
  const editar = proteger({ permiso: 'cultivos.cultivos.editar' });
  const eliminar = proteger({ permiso: 'cultivos.cultivos.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaDestino },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:destinoId`, {
    schema: { ...conId, body: esquemaDestino },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:destinoId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasDestinos(
  controlador: DestinosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.cultivos.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:destinoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
