import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { InventariosControlador } from './inventarios.controlador.js';
import {
  esquemaAnulacionDeInventario,
  esquemaCierreDeInventario,
  esquemaConteo,
  esquemaFiltrosDeInventarios,
  esquemaInventario,
  esquemaParamsInventario,
  esquemaSobrante,
} from './inventarios.esquemas-http.js';

const etiquetas = ['Activos fijos'];
const base = '/activos-fijos/inventarios';
const permiso = (accion: string) => proteger({ permiso: `activos-fijos.inventarios.${accion}` });
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Ver (lista y detalle) con `inventarios.ver` y abrir con `.crear`. */
function rutasDeApertura(app: Aplicacion, controlador: InventariosControlador) {
  app.get(base, {
    schema: { tags: etiquetas, querystring: esquemaFiltrosDeInventarios },
    preHandler: permiso('ver'),
    handler: controlador.listar,
  });
  app.post(base, {
    schema: { tags: etiquetas, body: esquemaInventario },
    preHandler: permiso('crear'),
    handler: controlador.abrir,
  });
  app.get(`${base}/:id`, {
    schema: { tags: etiquetas, params: esquemaParamsInventario },
    preHandler: permiso('ver'),
    handler: controlador.obtener,
  });
}

/** Contar y anotar sobrantes con `inventarios.contar`: la ruta más usada del inventario, sin límite propio. */
function rutasDeConteo(app: Aplicacion, controlador: InventariosControlador) {
  app.post(`${base}/:id/contar`, {
    schema: { tags: etiquetas, params: esquemaParamsInventario, body: esquemaConteo },
    preHandler: permiso('contar'),
    handler: controlador.contar,
  });
  app.post(`${base}/:id/sobrantes`, {
    schema: { tags: etiquetas, params: esquemaParamsInventario, body: esquemaSobrante },
    preHandler: permiso('contar'),
    handler: controlador.registrarSobrante,
  });
}

/** Cerrar con `inventarios.cerrar` y anular uno en curso con `inventarios.anular`. */
function rutasDeCierre(app: Aplicacion, controlador: InventariosControlador) {
  app.post(`${base}/:id/cerrar`, {
    schema: { tags: etiquetas, params: esquemaParamsInventario, body: esquemaCierreDeInventario },
    preHandler: permiso('cerrar'),
    handler: controlador.cerrar,
  });
  app.post(`${base}/:id/anular`, {
    schema: { tags: etiquetas, params: esquemaParamsInventario, body: esquemaAnulacionDeInventario },
    preHandler: permiso('anular'),
    handler: controlador.anular,
  });
}

/** Las rutas del inventario físico; las bajas y traslados que propone se hacen con sus rutas y permisos de siempre. */
export function rutasInventarios(controlador: InventariosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeApertura(app, controlador);
    rutasDeConteo(app, controlador);
    rutasDeCierre(app, controlador);
  };
}
