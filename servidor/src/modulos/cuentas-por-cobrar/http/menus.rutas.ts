import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { MenusControlador } from './menus.controlador.js';
import { esquemaConsultaDeMenus, esquemaMenu, esquemaParamsMenu } from './menus.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/menus';
const conId = { tags: etiquetas, params: esquemaParamsMenu };
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.menus.${accion}` });

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: MenusControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaMenu },
    preHandler: permiso('crear'),
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:menuId`, {
    schema: { ...conId, body: esquemaMenu },
    preHandler: permiso('editar'),
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:menuId`, { schema: conId, preHandler: permiso('eliminar'), handler: controlador.eliminar });
}

export function rutasMenus(controlador: MenusControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemaConsultaDeMenus },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/productos`, {
      schema: { tags: etiquetas },
      preHandler: permiso('ver'),
      handler: controlador.productos,
    });
    app.get(`${RUTA}/:menuId`, { schema: conId, preHandler: permiso('ver'), handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
  };
}
