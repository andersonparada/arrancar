import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AbonosControlador } from './abonos.controlador.js';
import {
  esquemaAbono,
  esquemaAnulacionDeAbono,
  esquemaParamsDeAbono,
  esquemaParamsDeAbonos,
} from './abonos.esquemas-http.js';

const tags = ['Planilla'];
const RUTA = '/planilla/descuentos/:descuentoId/abonos';

/** Los abonos de un anticipo o una deuda con el patrono: ver con el descuento; registrar y anular piden su permiso. */
export function rutasDeAbonos(controlador: AbonosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, params: esquemaParamsDeAbonos },
      preHandler: proteger({ permiso: 'planilla.descuentos.ver' }),
      handler: controlador.listar,
    });
    app.post(RUTA, {
      schema: { tags, params: esquemaParamsDeAbonos, body: esquemaAbono },
      preHandler: proteger({ permiso: 'planilla.anticipos.abonar' }),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:abonoId/anular`, {
      schema: { tags, params: esquemaParamsDeAbono, body: esquemaAnulacionDeAbono },
      preHandler: proteger({ permiso: 'planilla.anticipos.abonar' }),
      handler: controlador.anular,
    });
  };
}
