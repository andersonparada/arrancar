import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DepositosDeEfectivoControlador } from './depositos-de-efectivo.controlador.js';
import {
  esquemaAnularDeposito,
  esquemaCorregirDeposito,
  esquemaDepositarEfectivo,
  esquemaListarDepositos,
  esquemaParamsDeDeposito,
  esquemaTopeDelDeposito,
} from './depositos-de-efectivo.esquemas-http.js';
import { hojaDePendientes } from './excel-de-efectivo.js';
import { rutasDeReporteDeEfectivo, type ReporteDeEfectivo } from './reporte-de-efectivo.rutas.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/depositos-de-efectivo';

/** «Efectivo sin depositar», con su Excel. */
const reporteDePendientes = (controlador: DepositosDeEfectivoControlador): ReporteDeEfectivo<object> => ({
  nombre: 'efectivo-sin-depositar',
  titulo: 'Efectivo sin depositar',
  filtro: z.object({}),
  ver: (operador) => controlador.verPendientes(operador),
  hoja: async (operador) => hojaDePendientes(await controlador.verPendientes(operador)),
});

/**
 * Depositar el efectivo cobrado directo (§24.8-E): ver, depositar y anular, y el reporte de efectivo sin depositar con su
 * antigüedad. La lista de pendientes sirve a la ventana de depósito (permiso de depositar) y al reporte (de cartera).
 */
export function rutasDeDepositosDeEfectivo(controlador: DepositosDeEfectivoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(acciones(controlador));
    await app.register(correccion(controlador));
    await app.register(rutasDeReporteDeEfectivo(reporteDePendientes(controlador)));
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
    const depositar = proteger({ permiso: 'cuentas-por-cobrar.cobros.depositar-efectivo' });
    app.get(`${RUTA}/pendientes`, { schema: { tags }, preHandler: depositar, handler: controlador.pendientes });
    app.get(`${RUTA}/tope`, {
      schema: { tags, querystring: esquemaTopeDelDeposito },
      preHandler: depositar,
      handler: controlador.tope,
    });
    app.get(`${RUTA}/:id`, {
      schema: { tags, params: esquemaParamsDeDeposito },
      preHandler: ver,
      handler: controlador.obtener,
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

/** Corregir pide los dos permisos: anular un depósito y depositar. */
function correccion(controlador: DepositosDeEfectivoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ambos = [
      proteger({ permiso: 'cuentas-por-cobrar.cobros.anular-deposito-de-efectivo' }),
      proteger({ permiso: 'cuentas-por-cobrar.cobros.depositar-efectivo' }),
    ];
    app.post(`${RUTA}/:id/corregir`, {
      schema: { tags, params: esquemaParamsDeDeposito, body: esquemaCorregirDeposito },
      preHandler: ambos,
      handler: controlador.corregir,
    });
    app.get(`${RUTA}/:id/tope-de-correccion`, {
      schema: { tags, params: esquemaParamsDeDeposito, querystring: esquemaTopeDelDeposito },
      preHandler: ambos,
      handler: controlador.topeDeCorreccion,
    });
  };
}
