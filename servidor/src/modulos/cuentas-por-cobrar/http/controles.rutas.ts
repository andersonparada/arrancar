import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ControlesControlador } from './controles.controlador.js';
import { esquemaControles } from './controles.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/controles';

/** Ver y guardar los controles de la empresa, con un solo permiso: `controles.configurar`. */
export function rutasDeControles(controlador: ControlesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const configurar = proteger({ permiso: 'cuentas-por-cobrar.controles.configurar' });
    app.get(RUTA, { schema: { tags }, preHandler: configurar, handler: controlador.obtener });
    app.put(RUTA, { schema: { tags, body: esquemaControles }, preHandler: configurar, handler: controlador.guardar });
  };
}
