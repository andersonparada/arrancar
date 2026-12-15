import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CierreControlador } from './cierre.controlador.js';
import { esquemaCierre, esquemaReapertura } from './cierre.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/cierre';

/** Ver el cierre es `.ver`; cerrar y reabrir tienen cada uno su permiso (reabrir es el más delicado). */
export function rutasCierre(controlador: CierreControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'ganaderia.periodos.ver' }),
      handler: controlador.consultar,
    });
    app.post(`${RUTA}/cerrar`, {
      schema: { tags: etiquetas, body: esquemaCierre },
      preHandler: proteger({ permiso: 'ganaderia.periodos.cerrar' }),
      handler: controlador.cerrar,
    });
    app.post(`${RUTA}/reabrir`, {
      schema: { tags: etiquetas, body: esquemaReapertura },
      preHandler: proteger({ permiso: 'ganaderia.periodos.reabrir' }),
      handler: controlador.reabrir,
    });
  };
}
