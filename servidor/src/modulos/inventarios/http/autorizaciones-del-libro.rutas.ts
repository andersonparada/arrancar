import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AutorizacionesDelLibroControlador } from './autorizaciones-del-libro.controlador.js';
import {
  esquemaAutorizacionDelLibro,
  esquemaParamsAutorizacionDelLibro,
} from './autorizaciones-del-libro.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Inventarios'];
const RUTA = '/inventarios/autorizaciones-del-libro';

const conId = { tags: etiquetas, params: esquemaParamsAutorizacionDelLibro };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: AutorizacionesDelLibroControlador) {
  const crear = proteger({ permiso: 'inventarios.autorizaciones-del-libro.crear' });
  const editar = proteger({ permiso: 'inventarios.autorizaciones-del-libro.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaAutorizacionDelLibro },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:autorizacionDelLibroId`, {
    schema: { ...conId, body: esquemaAutorizacionDelLibro },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:autorizacionDelLibroId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'inventarios.autorizaciones-del-libro.eliminar' }),
    handler: controlador.eliminar,
  });
}

export function rutasAutorizacionesDelLibro(controlador: AutorizacionesDelLibroControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'inventarios.autorizaciones-del-libro.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:autorizacionDelLibroId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
  };
}
