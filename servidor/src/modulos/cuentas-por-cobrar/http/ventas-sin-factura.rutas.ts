import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConfirmarVentasSinFactura } from '../aplicacion/casos-uso/ventas-sin-factura/confirmar-ventas-sin-factura.js';
import type { ListarVentasSinFactura } from '../aplicacion/casos-uso/ventas-sin-factura/listar-ventas-sin-factura.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas-sin-factura';
const delMes = z.object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes va como AAAA-MM.') });

interface Casos {
  listar: ListarVentasSinFactura;
  confirmar: ConfirmarVentasSinFactura;
}

/** El ajuste de fin de mes; sin Factura electrónica o Libro de ventas responde 404. */
export function rutasVentasSinFactura(casos: Casos): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: delMes },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas-sin-factura.confirmar' }),
      handler: (solicitud) => casos.listar.ejecutar(operadorDe(solicitud), solicitud.query),
    });
    app.post(`${RUTA}/confirmar`, {
      schema: { tags: etiquetas, body: delMes },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas-sin-factura.confirmar' }),
      handler: (solicitud) => casos.confirmar.ejecutar(operadorDe(solicitud), solicitud.body),
    });
  };
}
