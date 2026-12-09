import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DepositosDeEfectivoControlador } from './depositos-de-efectivo.controlador.js';
import {
  esquemaAnularDeposito,
  esquemaDepositarEfectivo,
  esquemaListarDepositos,
  esquemaParamsDeDeposito,
} from './depositos-de-efectivo.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/depositos-de-efectivo';

/**
 * Depositar el efectivo cobrado directo (§24.8-E): ver, depositar y anular, y el reporte de efectivo sin depositar con su
 * antigüedad. La lista de pendientes sirve a la ventana de depósito (permiso de depositar) y al reporte (de cartera).
 */
export function rutasDeDepositosDeEfectivo(controlador: DepositosDeEfectivoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(acciones(controlador));
  };
}

function lecturas(controlador: DepositosDeEfectivoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.cobros.ver' });
    app.get(RUTA, {
      schema: { tags, querystring: esquemaListarDepositos },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get(`${RUTA}/pendientes`, {
      schema: { tags },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.depositar-efectivo' }),
      handler: controlador.pendientes,
    });
    app.get(`${RUTA}/:id`, {
      schema: { tags, params: esquemaParamsDeDeposito },
      preHandler: ver,
      handler: controlador.obtener,
    });
    app.get('/cuentas-por-cobrar/reportes/efectivo-sin-depositar', {
      schema: { tags },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.reportes-de-cartera.ver' }),
      handler: controlador.pendientes,
    });
  };
}

function acciones(controlador: DepositosDeEfectivoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(RUTA, {
      schema: { tags, body: esquemaDepositarEfectivo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.depositar-efectivo' }),
      handler: controlador.depositar,
    });
    app.post(`${RUTA}/:id/anular`, {
      schema: { tags, params: esquemaParamsDeDeposito, body: esquemaAnularDeposito },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.anular-deposito-de-efectivo' }),
      handler: controlador.anular,
    });
  };
}
