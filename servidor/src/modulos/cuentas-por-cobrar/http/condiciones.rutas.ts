import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CondicionesControlador } from './condiciones.controlador.js';
import { esquemaCambioDeCondiciones, esquemaParamsDeCliente } from './condiciones.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Los días y el límite de crédito que la empresa le da a un cliente (por empresa, VU-P9). */
export function rutasDeCondiciones(controlador: CondicionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/clientes/:clienteId/condiciones-de-credito', {
      schema: { tags, params: esquemaParamsDeCliente },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.documentos.ver' }),
      handler: controlador.obtener,
    });
    app.put('/cuentas-por-cobrar/clientes/:clienteId/condiciones-de-credito', {
      schema: { tags, params: esquemaParamsDeCliente, body: esquemaCambioDeCondiciones },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.condiciones-de-credito.editar' }),
      handler: controlador.guardar,
    });
  };
}
