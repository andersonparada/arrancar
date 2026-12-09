import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { TiposDeLaborControlador } from './tipos-de-labor.controlador.js';
import { esquemaTipoDeLabor, esquemaParamsTipoDeLabor } from './tipos-de-labor.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/tipos-de-labor';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'tipos-de-labor',
  permisos: { importar: 'cultivos.tipos-de-labor.importar', exportar: 'cultivos.tipos-de-labor.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsTipoDeLabor };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: TiposDeLaborControlador) {
  const crear = proteger({ permiso: 'cultivos.tipos-de-labor.crear' });
  const editar = proteger({ permiso: 'cultivos.tipos-de-labor.editar' });
  const eliminar = proteger({ permiso: 'cultivos.tipos-de-labor.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaTipoDeLabor },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:tipoDeLaborId`, {
    schema: { ...conId, body: esquemaTipoDeLabor },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:tipoDeLaborId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasTiposDeLabor(
  controlador: TiposDeLaborControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cultivos.tipos-de-labor.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:tipoDeLaborId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
