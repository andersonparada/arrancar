import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { IsrMensualControlador } from './isr-mensual.controlador.js';
import {
  esquemaAnulacionDelPagoDelIsr,
  esquemaMarcaDePagadoDelIsr,
  esquemaParamsDelPeriodo,
} from './libro.esquemas-http.js';

const tags = ['Libro de ventas'];
const RUTA = '/libro-de-ventas/isr-mensual/:periodo';

/** Ver el ISR mensual exige `libro.ver`; marcar el mes como pagado o anular la marca, `isr-mensual.pagar`. */
export const rutasDelIsrMensual =
  (controlador: IsrMensualControlador): FastifyPluginAsyncZod =>
  async (app) => {
    const params = esquemaParamsDelPeriodo;
    const pagar = proteger({ permiso: 'libro-de-ventas.isr-mensual.pagar' });
    app.get(RUTA, {
      schema: { tags, params },
      preHandler: proteger({ permiso: 'libro-de-ventas.libro.ver' }),
      handler: controlador.consultar,
    });
    app.post(`${RUTA}/pagado`, {
      schema: { tags, params, body: esquemaMarcaDePagadoDelIsr },
      preHandler: pagar,
      handler: controlador.marcarPagado,
    });
    app.post(`${RUTA}/pagado/anular`, {
      schema: { tags, params, body: esquemaAnulacionDelPagoDelIsr },
      preHandler: pagar,
      handler: controlador.anularPago,
    });
  };
