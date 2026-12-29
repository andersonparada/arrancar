import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { OrigenesControlador } from './origenes.controlador.js';
import { esquemaOrigenes } from './origenes.esquemas-http.js';
import { esquemaParamsRubro } from './rubros.esquemas-http.js';

const etiquetas = ['Presupuestos'];
const RUTA = '/presupuestos/rubros';
const conId = { tags: etiquetas, params: esquemaParamsRubro };

/** Las cuentas y los conceptos de cada rubro. */
export function rutasOrigenes(controlador: OrigenesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'presupuestos.rubros.ver' });
    const editar = proteger({ permiso: 'presupuestos.rubros.editar' });

    app.get(`${RUTA}/origenes-disponibles`, {
      schema: { tags: etiquetas },
      preHandler: editar,
      handler: controlador.disponibles,
    });
    app.get(`${RUTA}/:rubroId/origenes`, { schema: conId, preHandler: ver, handler: controlador.consultar });
    app.put(`${RUTA}/:rubroId/origenes`, {
      schema: { ...conId, body: esquemaOrigenes },
      preHandler: editar,
      handler: controlador.guardar,
    });
  };
}
