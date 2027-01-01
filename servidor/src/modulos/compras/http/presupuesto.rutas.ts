import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AvisarDelPresupuesto } from '../aplicacion/casos-uso/presupuesto/avisar-del-presupuesto.js';
import { VER_PRECIOS } from '../permisos.js';
import { esquemaParamsOrden } from './ordenes.esquemas-http.js';

export function rutasDelPresupuestoDeLaOrden(avisar: AvisarDelPresupuesto): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/compras/ordenes/:ordenId/presupuesto', {
      schema: { tags: ['Órdenes de compra'], params: esquemaParamsOrden },
      preHandler: proteger({
        permiso: 'compras.ordenes.ver',
        ademas: { permiso: VER_PRECIOS, mensaje: 'Para esto también necesita ver los precios.' },
      }),
      handler: (solicitud) =>
        avisar.ejecutar(operadorDe(solicitud), {
          ordenId: solicitud.params.ordenId,
          permisos: contextoDe(solicitud).permisos,
        }),
    });
  };
}
