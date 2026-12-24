import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { LotesVencidosControlador } from './lotes-vencidos.controlador.js';
import { esquemaDeDescarga, esquemaDeEntrega, esquemaDeVenta } from './lotes-vencidos.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/lotes-vencidos';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}`, soporte: 'consulta' });

/** Lo que se autorizaría, antes de pedir la contraseña; cada operación con el permiso de hacerla. */
export function rutasLotesVencidos(controlador: LotesVencidosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(`${RUTA}/venta`, {
      schema: { tags: etiquetas, body: esquemaDeVenta },
      preHandler: permiso('crear'),
      handler: controlador.ver,
    });
    app.post(`${RUTA}/entrega`, {
      schema: { tags: etiquetas, body: esquemaDeEntrega },
      preHandler: permiso('crear'),
      handler: controlador.ver,
    });
    app.post(`${RUTA}/descarga`, {
      schema: { tags: etiquetas, body: esquemaDeDescarga },
      preHandler: permiso('descargar-pendientes'),
      handler: controlador.ver,
    });
  };
}
