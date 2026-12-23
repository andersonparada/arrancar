import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { RegistrarLimiteDeConsultasSuperado } from '../aplicacion/casos-uso/pagos-en-caja/registrar-limite-de-consultas.js';
import { limitarConsultasDeCaja } from './limite-de-consultas-de-caja.js';
import type { PagosEnCajaControlador } from './pagos-en-caja.controlador.js';
import {
  esquemaAnularRecibo,
  esquemaBuscarClientes,
  esquemaClienteDelPago,
  esquemaCobroDelPago,
  esquemaPagosDelTurno,
  esquemaRegistrarPago,
} from './pagos-en-caja.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/pagos';
const PERMISO = 'cuentas-por-cobrar.pagos.recibir';
const MOSTRADOR = '/cuentas-por-cobrar/mostrador';

interface PiezasDeLasRutas {
  controlador: PagosEnCajaControlador;
  alPasarse: RegistrarLimiteDeConsultasSuperado;
}

/** Lo que el cajero consulta para cobrar: turnos y medios, clientes y lo que deben. */
function consultasParaCobrar({ controlador, alPasarse }: PiezasDeLasRutas): FastifyPluginAsyncZod {
  return async (app) => {
    const recibir = proteger({ permiso: PERMISO });
    const limite = limitarConsultasDeCaja(app, alPasarse);
    app.get(`${RUTA}/opciones`, { schema: { tags }, preHandler: recibir, handler: controlador.opciones });
    app.get(`${RUTA}/clientes`, {
      schema: { tags, querystring: esquemaBuscarClientes },
      preHandler: [recibir, limite('buscar-clientes')],
      handler: controlador.clientes,
    });
    app.get(`${RUTA}/clientes/:clienteId/cargos`, {
      schema: { tags, params: esquemaClienteDelPago },
      preHandler: [recibir, limite('deuda-del-cliente')],
      handler: controlador.deuda,
    });
  };
}

/** La búsqueda de clientes al vender y lo que deben, para quien vende sin cobrar pagos. */
function clientesDelMostrador({ controlador, alPasarse }: PiezasDeLasRutas): FastifyPluginAsyncZod {
  return async (app) => {
    const limite = limitarConsultasDeCaja(app, alPasarse);
    app.get(`${MOSTRADOR}/clientes`, {
      schema: { tags, querystring: esquemaBuscarClientes },
      preHandler: [proteger({ permiso: 'cuentas-por-cobrar.ventas.crear' }), limite('buscar-clientes')],
      handler: controlador.clientes,
    });
    app.get(`${MOSTRADOR}/clientes/:clienteId/credito`, {
      schema: { tags, params: esquemaClienteDelPago },
      preHandler: [proteger({ permiso: 'cuentas-por-cobrar.ventas.credito' }), limite('deuda-del-cliente')],
      handler: controlador.credito,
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

/** Recibir el pago de un cliente en la caja, sus recibos y su anulación. */
export function rutasDePagosEnCaja(piezas: PiezasDeLasRutas): FastifyPluginAsyncZod {
  const { controlador } = piezas;
  return async (app) => {
    await app.register(consultasParaCobrar(piezas));
    await app.register(clientesDelMostrador(piezas));
    await app.register(recibosDeLosPagos(controlador));
    app.get(`${RUTA}/:cobroId/anulacion`, {
      schema: { tags, params: esquemaCobroDelPago },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.pagos.anular' }),
      handler: controlador.paraAnular,
    });
    app.post(`${RUTA}/:cobroId/anular`, {
      schema: { tags, params: esquemaCobroDelPago, body: esquemaAnularRecibo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.pagos.anular' }),
      handler: controlador.anular,
    });
    app.post(RUTA, {
      schema: { tags, body: esquemaRegistrarPago },
      preHandler: proteger({ permiso: PERMISO }),
      handler: controlador.registrar,
    });
  };
}
