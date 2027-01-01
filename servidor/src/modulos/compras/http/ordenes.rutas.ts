import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { VER_PRECIOS } from '../permisos.js';
import type { OrdenesControlador } from './ordenes.controlador.js';
import {
  esquemaCorreccion,
  esquemaEnvio,
  esquemaFiltro,
  esquemaDesenlace,
  esquemaOrden,
  esquemaParamsLinea,
  esquemaParamsOrden,
  esquemaRevisionVista,
} from './ordenes.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Órdenes de compra'];
const RUTA = '/compras/ordenes';
const UNA = `${RUTA}/:ordenId`;
const conId = { tags: etiquetas, params: esquemaParamsOrden };

/** Escribir una orden es escribir precios: además del permiso de la acción pide verlos. */
const protegerEscritura = (accion: 'crear' | 'editar') =>
  proteger({
    permiso: `compras.ordenes.${accion}`,
    ademas: { permiso: VER_PRECIOS, mensaje: 'Para esto también necesita ver los precios.' },
  });

function rutasDeLectura(app: Aplicacion, controlador: OrdenesControlador) {
  const ver = proteger({ permiso: 'compras.ordenes.ver' });

  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltro },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(UNA, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.get(`${UNA}/versiones`, { schema: conId, preHandler: ver, handler: controlador.versiones });
}

function rutasDeEscritura(app: Aplicacion, controlador: OrdenesControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaOrden },
    preHandler: protegerEscritura('crear'),
    handler: controlador.crear,
  });
  app.put(UNA, {
    schema: { ...conId, body: esquemaCorreccion },
    preHandler: protegerEscritura('editar'),
    handler: controlador.corregir,
  });
  app.delete(UNA, {
    schema: { ...conId, body: esquemaRevisionVista },
    preHandler: proteger({ permiso: 'compras.ordenes.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Cada paso de la orden exige su propio permiso. */
function rutasDeEstado(app: Aplicacion, controlador: OrdenesControlador) {
  app.post(`${UNA}/enviar`, {
    schema: { ...conId, body: esquemaEnvio },
    preHandler: proteger({ permiso: 'compras.ordenes.enviar' }),
    handler: controlador.enviar,
  });
  app.post(`${UNA}/cerrar`, {
    schema: { ...conId, body: esquemaDesenlace },
    preHandler: proteger({ permiso: 'compras.ordenes.cerrar' }),
    handler: controlador.cerrar,
  });
  app.post(`${UNA}/lineas/:lineaId/cerrar`, {
    schema: { tags: etiquetas, params: esquemaParamsLinea, body: esquemaDesenlace },
    preHandler: proteger({ permiso: 'compras.ordenes.cerrar' }),
    handler: controlador.cerrarLinea,
  });
  app.post(`${UNA}/anular`, {
    schema: { ...conId, body: esquemaDesenlace },
    preHandler: proteger({ permiso: 'compras.ordenes.anular' }),
    handler: controlador.anular,
  });
}

export function rutasOrdenes(controlador: OrdenesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeEscritura(app, controlador);
    rutasDeEstado(app, controlador);
  };
}
