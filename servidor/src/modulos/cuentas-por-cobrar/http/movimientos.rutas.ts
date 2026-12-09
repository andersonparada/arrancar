import type { FastifyInstance } from 'fastify';
import type { FastifyPluginAsyncZod, ZodTypeProvider } from 'fastify-type-provider-zod';
import { PERMISO_DE_CONFIRMAR } from '../dominio/reglas-de-movimientos.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { MovimientosControlador } from './movimientos.controlador.js';
import {
  esquemaAnularMovimiento,
  esquemaConfirmarMovimiento,
  esquemaFiltroDeMovimientos,
  esquemaParamsMovimiento,
  esquemaRechazarMovimiento,
  esquemaRegistrarMovimiento,
} from './movimientos.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/movimientos';
const P = 'cuentas-por-cobrar.movimientos';

function rutasDeLectura(app: FastifyInstance, controlador: MovimientosControlador): void {
  const ver = proteger({ permiso: `${P}.ver` });
  const zod = app.withTypeProvider<ZodTypeProvider>();
  zod.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeMovimientos },
    preHandler: ver,
    handler: controlador.listar,
  });
  zod.get(`${RUTA}/:movimientoId`, {
    schema: { tags: etiquetas, params: esquemaParamsMovimiento },
    preHandler: ver,
    handler: controlador.obtener,
  });
}

function rutaDeNotasParaConfirmar(app: FastifyInstance, controlador: MovimientosControlador): void {
  app.withTypeProvider<ZodTypeProvider>().get(`${RUTA}/:movimientoId/notas-para-confirmar`, {
    schema: { tags: etiquetas, params: esquemaParamsMovimiento },
    preHandler: proteger({ permiso: PERMISO_DE_CONFIRMAR }),
    handler: controlador.notasParaConfirmar,
  });
}

function rutasDeEscritura(app: FastifyInstance, controlador: MovimientosControlador): void {
  const zod = app.withTypeProvider<ZodTypeProvider>();
  const delModulo = proteger({ modulo: 'cuentas-por-cobrar' });
  const porId = { tags: etiquetas, params: esquemaParamsMovimiento };
  zod.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaRegistrarMovimiento },
    preHandler: delModulo,
    handler: controlador.registrar,
  });
  zod.post(`${RUTA}/:movimientoId/anular`, {
    schema: { ...porId, body: esquemaAnularMovimiento },
    preHandler: proteger({ permiso: `${P}.anular` }),
    handler: controlador.anular,
  });
  zod.post(`${RUTA}/:movimientoId/confirmar`, {
    schema: { ...porId, body: esquemaConfirmarMovimiento },
    preHandler: delModulo,
    handler: controlador.confirmar,
  });
  zod.post(`${RUTA}/:movimientoId/rechazar`, {
    schema: { ...porId, body: esquemaRechazarMovimiento },
    preHandler: delModulo,
    handler: controlador.rechazar,
  });
}

/**
 * Registrar, confirmar y rechazar sirven a varios tipos con una sola dirección: la ruta pide la sesión y el módulo, y el
 * caso de uso exige el permiso del tipo (`ingresar`, `gastar`, `comprar`, `retirar`, `depositar`, `trasladar`) o
 * `confirmar`.
 */
export function rutasMovimientos(controlador: MovimientosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutaDeNotasParaConfirmar(app, controlador);
    rutasDeEscritura(app, controlador);
  };
}
