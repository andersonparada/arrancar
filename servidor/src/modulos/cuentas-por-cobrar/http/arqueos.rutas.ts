import type { FastifyInstance } from 'fastify';
import type { FastifyPluginAsyncZod, ZodTypeProvider } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ArqueosControlador } from './arqueos.controlador.js';
import {
  esquemaAnularArqueo,
  esquemaFiltroDeArqueos,
  esquemaParamsArqueo,
  esquemaParamsTurnoDeArqueo,
  esquemaReabrirTurno,
  esquemaRegistrarArqueo,
} from './arqueos.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const TURNOS = '/cuentas-por-cobrar/turnos';
const ARQUEOS = '/cuentas-por-cobrar/arqueos';
const P = 'cuentas-por-cobrar';

function rutasDeConsultaYAnulacion(app: FastifyInstance, controlador: ArqueosControlador): void {
  const zod = app.withTypeProvider<ZodTypeProvider>();
  const ver = proteger({ permiso: `${P}.arqueos.ver` });
  zod.get(ARQUEOS, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeArqueos },
    preHandler: ver,
    handler: controlador.listar,
  });
  zod.get(`${ARQUEOS}/:arqueoId`, {
    schema: { tags: etiquetas, params: esquemaParamsArqueo },
    preHandler: ver,
    handler: controlador.obtener,
  });
  zod.post(`${ARQUEOS}/:arqueoId/anular`, {
    schema: { tags: etiquetas, params: esquemaParamsArqueo, body: esquemaAnularArqueo },
    preHandler: proteger({ permiso: `${P}.arqueos.anular` }),
    handler: controlador.anular,
  });
}

function rutasDeArqueosPorTurno(app: FastifyInstance, controlador: ArqueosControlador): void {
  const zod = app.withTypeProvider<ZodTypeProvider>();
  zod.post(`${TURNOS}/:turnoId/arqueos`, {
    schema: { tags: etiquetas, params: esquemaParamsTurnoDeArqueo, body: esquemaRegistrarArqueo },
    preHandler: proteger({ permiso: `${P}.arqueos.crear` }),
    handler: controlador.registrar,
  });
  zod.get(`${TURNOS}/:turnoId/resumen`, {
    schema: { tags: etiquetas, params: esquemaParamsTurnoDeArqueo },
    preHandler: proteger({ permiso: `${P}.turnos.ver` }),
    handler: controlador.resumen,
  });
}

function rutasDeCierre(app: FastifyInstance, controlador: ArqueosControlador): void {
  const zod = app.withTypeProvider<ZodTypeProvider>();
  const params = esquemaParamsTurnoDeArqueo;
  zod.post(`${TURNOS}/:turnoId/cerrar`, {
    schema: { tags: etiquetas, params },
    preHandler: proteger({ permiso: `${P}.turnos.cerrar` }),
    handler: controlador.cerrar,
  });
  zod.post(`${TURNOS}/:turnoId/reabrir`, {
    schema: { tags: etiquetas, params, body: esquemaReabrirTurno },
    preHandler: proteger({ permiso: `${P}.turnos.reabrir` }),
    handler: controlador.reabrir,
  });
}

/** Arqueos de caja y el cierre y la reapertura de turnos; cada acción exige su propio permiso. */
export function rutasArqueos(controlador: ArqueosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsultaYAnulacion(app, controlador);
    rutasDeArqueosPorTurno(app, controlador);
    rutasDeCierre(app, controlador);
  };
}
