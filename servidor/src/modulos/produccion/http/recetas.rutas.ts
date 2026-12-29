import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { RecetasControlador } from './recetas.controlador.js';
import {
  esquemaFiltrosDeRecetas,
  esquemaParamsReceta,
  esquemaPublicacion,
  esquemaReceta,
} from './recetas.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Producción'];
const RUTA = '/produccion/recetas';

const EN_EXCEL = { ruta: RUTA, archivo: 'recetas', permisos: { exportar: 'produccion.recetas.exportar' } };

const conId = { tags: etiquetas, params: esquemaParamsReceta };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: RecetasControlador) {
  const crear = proteger({ permiso: 'produccion.recetas.crear' });
  const editar = proteger({ permiso: 'produccion.recetas.editar' });
  const publicar = proteger({ permiso: 'produccion.recetas.publicar' });
  const eliminar = proteger({ permiso: 'produccion.recetas.eliminar' });
  const porId = `${RUTA}/:recetaId`;

  app.post(RUTA, { schema: { tags: etiquetas, body: esquemaReceta }, preHandler: crear, handler: controlador.crear });
  app.put(porId, {
    schema: { ...conId, body: esquemaReceta },
    preHandler: editar,
    handler: controlador.guardarBorrador,
  });
  app.post(`${porId}/publicar`, {
    schema: { ...conId, body: esquemaPublicacion },
    preHandler: publicar,
    handler: controlador.publicar,
  });
  app.post(`${porId}/inactivar`, { schema: conId, preHandler: editar, handler: controlador.inactivar });
  app.post(`${porId}/cambiar-forma`, { schema: conId, preHandler: editar, handler: controlador.cambiarForma });
  app.post(`${porId}/reactivar`, { schema: conId, preHandler: editar, handler: controlador.reactivar });
  app.delete(porId, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasRecetas(
  controlador: RecetasControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'produccion.recetas.ver' });

    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaFiltrosDeRecetas },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:recetaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    app.get(`${RUTA}/:recetaId/preparados`, { schema: conId, preHandler: ver, handler: controlador.preparados });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
