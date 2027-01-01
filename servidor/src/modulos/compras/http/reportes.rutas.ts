import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ReportesControlador } from './reportes.controlador.js';
import { esquemaDelFiltro, esquemaDelReporte } from './reportes.esquemas-http.js';

const schema = { tags: ['Órdenes de compra'], params: esquemaDelReporte, querystring: esquemaDelFiltro };
const UNO = '/compras/reportes/:reporte';

export function rutasReportes(controlador: ReportesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(UNO, {
      schema,
      preHandler: proteger({ permiso: 'compras.reportes.ver' }),
      handler: controlador.consultar,
    });
    app.get(`${UNO}/exportar`, {
      schema,
      preHandler: proteger({
        permiso: 'compras.reportes.exportar',
        ademas: { permiso: 'compras.reportes.ver', mensaje: 'Para esto también necesita ver los reportes.' },
      }),
      handler: controlador.exportar,
    });
  };
}
