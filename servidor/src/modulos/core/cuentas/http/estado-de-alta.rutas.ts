import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../compartido/http/guardias.js';
import { esquemaParamsCuenta } from './cuentas.esquemas-http.js';
import type { EstadoDeAltaControlador } from './estado-de-alta.controlador.js';
import { esquemaEstadoDeAlta } from './estado-de-alta.esquemas-http.js';

/** Solo superacceso; se pide al abrir una cuenta, nunca desde el listado (cada consulta deja rastro). */
export function rutasDeEstadoDeAlta(controlador: EstadoDeAltaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/plataforma/cuentas/:cuentaId/estado-de-alta', {
      schema: { tags: ['Plataforma'], params: esquemaParamsCuenta, response: { 200: esquemaEstadoDeAlta } },
      preHandler: proteger({ soloSuperacceso: true }),
      handler: controlador.estado,
    });
  };
}
