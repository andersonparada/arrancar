import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ChequesAnuladosControlador } from './cheques-anulados.controlador.js';
import {
  esquemaDescartarDeuda,
  esquemaDeshacerDecision,
  esquemaFiltroDeLaBandeja,
  esquemaParamsDeChequeAnulado,
  esquemaReconocerDeuda,
} from './cheques-anulados.esquemas-http.js';

const tags = ['Cuentas por pagar'];
const RUTA = '/cuentas-por-pagar/cheques-de-apertura-anulados';
const VER = 'cuentas-por-pagar.cheques-de-apertura-anulados.ver';
const DECIDIR = 'cuentas-por-pagar.cheques-de-apertura-anulados.decidir';

/** Ver la bandeja (`…ver`) y los débitos que pudieron pagar la deuda (`…decidir`). */
const rutasDeConsulta =
  (controlador: ChequesAnuladosControlador): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaFiltroDeLaBandeja },
      preHandler: proteger({ permiso: VER }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:movimientoId/pagos-sustitutos`, {
      schema: { tags, params: esquemaParamsDeChequeAnulado },
      preHandler: proteger({ permiso: DECIDIR }),
      handler: controlador.pagosSustitutos,
    });
  };

/** Reconocer, descartar y deshacer (`…decidir`). */
const rutasDeDecision =
  (controlador: ChequesAnuladosControlador): FastifyPluginAsyncZod =>
  async (app) => {
    const params = esquemaParamsDeChequeAnulado;
    const preHandler = proteger({ permiso: DECIDIR });
    app.post(`${RUTA}/:movimientoId/reconocer`, {
      schema: { tags, params, body: esquemaReconocerDeuda },
      preHandler,
      handler: controlador.reconocer,
    });
    app.post(`${RUTA}/:movimientoId/descartar`, {
      schema: { tags, params, body: esquemaDescartarDeuda },
      preHandler,
      handler: controlador.descartar,
    });
    app.post(`${RUTA}/:movimientoId/deshacer`, {
      schema: { tags, params, body: esquemaDeshacerDecision },
      preHandler,
      handler: controlador.deshacer,
    });
  };

/** La bandeja de cheques de apertura anulados: ver, reconocer, descartar y deshacer. */
export function rutasDeChequesAnulados(controlador: ChequesAnuladosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(rutasDeConsulta(controlador));
    await app.register(rutasDeDecision(controlador));
  };
}
