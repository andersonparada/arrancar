import type { FastifyInstance } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { respuestaDeLimiteExcedido } from '../../core/compartido/http/limite-de-solicitudes.js';
import type { PagosEnCajaControlador } from './pagos-en-caja.controlador.js';
import {
  esquemaBuscarClientes,
  esquemaClienteDelPago,
  esquemaCobroDelPago,
  esquemaPagosDelTurno,
  esquemaRegistrarPago,
} from './pagos-en-caja.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/pagos';
const PERMISO = 'cuentas-por-cobrar.pagos.recibir';

/** Constante de seguridad: el cajero busca clientes y ve su deuda sin `terceros.ver` ni `cobros.ver` (§24.8-N). */
const CONSULTAS_POR_MINUTO = 60;

/** Limita por usuario de la sesión las consultas de clientes y deudas, y deja constancia en el registro al pasarse. */
function limitarConsultas(app: FastifyInstance) {
  return app.rateLimit({
    max: CONSULTAS_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `consultas-de-caja:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: respuestaDeLimiteExcedido,
    onExceeded: (solicitud) =>
      solicitud.log.warn({ usuarioId: contextoDe(solicitud).usuario.id }, 'Límite de consultas de caja superado'),
  });
}

/** Lo que el cajero consulta para cobrar: turnos y medios, clientes y lo que deben. */
function consultasParaCobrar(controlador: PagosEnCajaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const recibir = proteger({ permiso: PERMISO });
    const limite = limitarConsultas(app);
    app.get(`${RUTA}/opciones`, { schema: { tags }, preHandler: recibir, handler: controlador.opciones });
    app.get(`${RUTA}/clientes`, {
      schema: { tags, querystring: esquemaBuscarClientes },
      preHandler: [recibir, limite],
      handler: controlador.clientes,
    });
    app.get(`${RUTA}/clientes/:clienteId/cargos`, {
      schema: { tags, params: esquemaClienteDelPago },
      preHandler: [recibir, limite],
      handler: controlador.deuda,
    });
  };
}

/** Los pagos del turno y los recibos de un pago, para imprimirlos. */
function recibosDeLosPagos(controlador: PagosEnCajaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const recibir = proteger({ permiso: PERMISO });
    app.get(RUTA, {
      schema: { tags, querystring: esquemaPagosDelTurno },
      preHandler: recibir,
      handler: controlador.delTurno,
    });
    app.get(`${RUTA}/:cobroId/recibos`, {
      schema: { tags, params: esquemaCobroDelPago },
      preHandler: recibir,
      handler: controlador.recibos,
    });
  };
}

/** Recibir el pago de un cliente en la caja y sus recibos. */
export function rutasDePagosEnCaja(controlador: PagosEnCajaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(consultasParaCobrar(controlador));
    await app.register(recibosDeLosPagos(controlador));
    app.post(RUTA, {
      schema: { tags, body: esquemaRegistrarPago },
      preHandler: proteger({ permiso: PERMISO }),
      handler: controlador.registrar,
    });
  };
}
