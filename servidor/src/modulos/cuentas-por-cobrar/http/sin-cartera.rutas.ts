import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { IngresarSinAuxiliar } from '../aplicacion/casos-uso/documentos/ingresar-sin-auxiliar.js';
import type { ListarSinCartera, ObtenerSinAclarar } from '../aplicacion/casos-uso/documentos/listar-sin-cartera.js';
import { esquemaIngresoSinAuxiliar, type IngresoSolicitado } from './sin-cartera.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/sin-cartera';

export interface CasosDeUsoSinCartera {
  listar: ListarSinCartera;
  ingresar: IngresarSinAuxiliar;
  sinAclarar: ObtenerSinAclarar;
}

/** La bandeja «Por cobrar sin cartera»: verla e ingresar lo elegido a la cartera. */
export function rutasSinCartera({ listar, ingresar, sinAclarar }: CasosDeUsoSinCartera): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'cuentas-por-cobrar.documentos.ingresar-sin-auxiliar' });
    app.get(RUTA, {
      schema: { tags },
      preHandler,
      handler: (solicitud: FastifyRequest) => listar.ejecutar(operadorDe(solicitud)),
    });
    app.get(`${RUTA}/por-aclarar`, {
      schema: { tags },
      preHandler,
      handler: (solicitud: FastifyRequest) => sinAclarar.ejecutar(operadorDe(solicitud)),
    });
    app.post(`${RUTA}/ingresar`, {
      schema: { tags, body: esquemaIngresoSinAuxiliar },
      preHandler,
      handler: (solicitud: FastifyRequest<{ Body: IngresoSolicitado }>) =>
        ingresar.ejecutar(operadorDe(solicitud), solicitud.body),
    });
  };
}
