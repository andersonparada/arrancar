import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { SalidasDeValoresControlador } from './salidas-de-valores.controlador.js';
import {
  esquemaAnularSalida,
  esquemaDarSalida,
  esquemaListarSalidas,
  esquemaParamsDeSalida,
} from './salidas-de-valores.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/salidas-de-valores';

/** Las salidas del dinero guardado (CXC-DG-C): ver, dar y anular. */
export function rutasDeSalidasDeValores(controlador: SalidasDeValoresControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.salidas-de-valores.ver' });
    app.get(RUTA, {
      schema: { tags, querystring: esquemaListarSalidas },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:id`, {
      schema: { tags, params: esquemaParamsDeSalida },
      preHandler: ver,
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags, body: esquemaDarSalida },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.salidas-de-valores.crear' }),
      handler: controlador.dar,
    });
    app.post(`${RUTA}/:id/anular`, {
      schema: { tags, params: esquemaParamsDeSalida, body: esquemaAnularSalida },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.salidas-de-valores.anular' }),
      handler: controlador.anular,
    });
  };
}
