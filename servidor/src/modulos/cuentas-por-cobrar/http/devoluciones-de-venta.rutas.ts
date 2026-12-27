import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DevolucionesDeVentaControlador } from './devoluciones-de-venta.controlador.js';
import { cuerpoDeLaDevolucionDeVenta, esquemaParamsDevolucionDeVenta } from './devoluciones-de-venta.esquemas-http.js';
import { esquemaParamsVenta } from './ventas.esquemas-http.js';

const tags = ['Ventas y cobros'];
const DE_LA_VENTA = '/cuentas-por-cobrar/ventas/:ventaId';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}` });

/** Devolver parte de una venta y ver lo devuelto. */
export function rutasDeDevolucionesDeVenta(controlador: DevolucionesDeVentaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${DE_LA_VENTA}/devolucion`, {
      schema: { tags, params: esquemaParamsVenta },
      preHandler: permiso('devolver'),
      handler: controlador.datos,
    });
    app.post(`${DE_LA_VENTA}/devoluciones`, {
      schema: { tags, params: esquemaParamsVenta, body: cuerpoDeLaDevolucionDeVenta },
      preHandler: permiso('devolver'),
      handler: controlador.registrar,
    });
    app.get(`${DE_LA_VENTA}/devoluciones`, {
      schema: { tags, params: esquemaParamsVenta },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.get('/cuentas-por-cobrar/devoluciones-de-venta/:id', {
      schema: { tags, params: esquemaParamsDevolucionDeVenta },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
  };
}
