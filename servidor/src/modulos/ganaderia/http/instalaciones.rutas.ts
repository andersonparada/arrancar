import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { InstalacionesControlador } from './instalaciones.controlador.js';
import { esquemaInstalacion, esquemaParamsInstalacion } from './instalaciones.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/instalaciones';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'instalaciones',
  permisos: { importar: 'ganaderia.instalaciones.importar', exportar: 'ganaderia.instalaciones.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsInstalacion };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: InstalacionesControlador) {
  const crear = proteger({ permiso: 'ganaderia.instalaciones.crear' });
  const editar = proteger({ permiso: 'ganaderia.instalaciones.editar' });
  const eliminar = proteger({ permiso: 'ganaderia.instalaciones.eliminar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaInstalacion },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:instalacionId`, {
    schema: { ...conId, body: esquemaInstalacion },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:instalacionId`, { schema: conId, preHandler: eliminar, handler: controlador.eliminar });
}

export function rutasInstalaciones(
  controlador: InstalacionesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.instalaciones.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:instalacionId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
