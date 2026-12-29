import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CompensacionesControlador } from './compensaciones.controlador.js';
import {
  esquemaListarCompensaciones,
  esquemaParamsDeCompensacion,
  esquemaPropuestaDeCompensacion,
  esquemaRegistrarCompensacion,
} from './compensaciones.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/compensaciones';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.compensaciones.${accion}` });

/** Además del propio, los de cada mitad: si no, el permiso de compensar sería un atajo para pagar y cobrar. */
const tambien =
  (...permisos: string[]) =>
  async (solicitud: FastifyRequest): Promise<void> => {
    if (!permisos.every((clave) => solicitud.contexto?.permisos.has(clave))) throw new AccesoDenegado();
  };

const PARA_REGISTRAR = tambien('cuentas-por-pagar.pagos.emitir', 'cuentas-por-cobrar.cobros.crear');
const PARA_PROPONER = tambien('cuentas-por-pagar.pagos.ver', 'cuentas-por-cobrar.documentos.ver');

/** Compensar lo que se le debe a una persona o empresa con lo que ella debe. */
export function rutasDeCompensaciones(controlador: CompensacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaListarCompensaciones },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/propuesta`, {
      schema: { tags, querystring: esquemaPropuestaDeCompensacion },
      preHandler: [permiso('crear'), PARA_PROPONER],
      handler: controlador.proponer,
    });
    app.get(`${RUTA}/:id`, {
      schema: { tags, params: esquemaParamsDeCompensacion },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
    app.post(RUTA, {
      schema: { tags, body: esquemaRegistrarCompensacion },
      preHandler: [permiso('crear'), PARA_REGISTRAR],
      handler: controlador.registrar,
    });
  };
}
