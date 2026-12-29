import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ProductosControlador } from './productos.controlador.js';
import {
  esquemaParamsProducto,
  esquemaProducto,
  esquemaVenderSinControl,
  esquemaVincularArticulo,
} from './productos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/productos';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'productos',
  permisos: { importar: 'cuentas-por-cobrar.productos.importar', exportar: 'cuentas-por-cobrar.productos.exportar' },
};

const conId = { tags: etiquetas, params: esquemaParamsProducto };

/** Cada acción de escritura exige su propio permiso. */
function rutasDeEscritura(app: Aplicacion, controlador: ProductosControlador) {
  const crear = proteger({ permiso: 'cuentas-por-cobrar.productos.crear' });
  const editar = proteger({ permiso: 'cuentas-por-cobrar.productos.editar' });

  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaProducto },
    preHandler: crear,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:productoId`, {
    schema: { ...conId, body: esquemaProducto },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.delete(`${RUTA}/:productoId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.productos.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Las dos únicas formas de cambiar lo que descarga un producto con ventas (§24.2). */
function rutasDeExistencia(app: Aplicacion, controlador: ProductosControlador) {
  app.post(`${RUTA}/vender-sin-control`, {
    schema: { tags: etiquetas, body: esquemaVenderSinControl },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.productos.vender-sin-control' }),
    handler: controlador.venderSinControl,
  });
  app.post(`${RUTA}/:productoId/vincular-articulo`, {
    schema: { ...conId, body: esquemaVincularArticulo },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.productos.editar' }),
    handler: controlador.vincular,
  });
}

export function rutasProductos(
  controlador: ProductosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.productos.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/articulos-al-momento`, {
      schema: { tags: etiquetas },
      preHandler: ver,
      handler: controlador.articulosAlMomento,
    });
    app.get(`${RUTA}/:productoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
    rutasDeEscritura(app, controlador);
    rutasDeExistencia(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
