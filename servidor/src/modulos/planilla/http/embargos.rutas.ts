import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { EmbargosControlador } from './embargos.controlador.js';
import {
  esquemaConsultaDeLasQueLiberan,
  esquemaConsultaDeLoLiberable,
  esquemaConsultaDeLoReasignable,
  esquemaReasignacion,
  esquemaDecision,
  esquemaDevolucion,
  esquemaFiltroDeAutorizaciones,
  esquemaLiberacion,
  esquemaMotivoDeAnulacion,
  esquemaParamsDeAutorizacion,
  esquemaParamsDeOrden,
  esquemaParamsDeResolucion,
  esquemaResolucion,
} from './embargos.esquemas-http.js';

const tags = ['Planilla'];
const RUTA_DE_LA_ORDEN = '/planilla/descuentos/:descuentoId';
const RUTA = '/planilla/autorizaciones-de-embargos';

/** Las resoluciones del juzgado y la bandeja de autorizaciones: lo que devuelve dinero pide dos personas. */
export function rutasDeEmbargos(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(`${RUTA_DE_LA_ORDEN}/confirmar-anulacion`, {
      schema: { tags, params: esquemaParamsDeOrden, body: esquemaMotivoDeAnulacion },
      preHandler: proteger({ permiso: 'planilla.descuentos.anular' }),
      handler: controlador.confirmarAnulacion,
    });
    for (const rutas of [
      rutasDeDevoluciones,
      rutasDeLiberaciones,
      rutasDeReasignaciones,
      rutasDeResoluciones,
      rutasDeLaBandeja,
      rutasDeAutorizaciones,
    ])
      await app.register(rutas(controlador));
  };
}

/** Lo retenido de más de una orden y pedir que se devuelva al trabajador. */
function rutasDeDevoluciones(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'planilla.retenciones.solicitar_liberacion' });
    app.get(`${RUTA_DE_LA_ORDEN}/retenido-de-mas`, {
      schema: { tags, params: esquemaParamsDeOrden },
      preHandler,
      handler: controlador.loRetenidoDeMas,
    });
    app.get('/planilla/embargos/retenido-de-mas', {
      schema: { tags },
      preHandler,
      handler: controlador.todoLoRetenidoDeMas,
    });
    app.post(`${RUTA_DE_LA_ORDEN}/devoluciones`, {
      schema: { tags, params: esquemaParamsDeOrden, body: esquemaDevolucion },
      preHandler,
      handler: controlador.solicitarDevolucion,
    });
  };
}

/** Cuánto se puede liberar de una línea y pedirlo. */
function rutasDeLiberaciones(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'planilla.retenciones.solicitar_liberacion' });
    app.get(`${RUTA_DE_LA_ORDEN}/liberaciones/posible`, {
      schema: { tags, params: esquemaParamsDeOrden, querystring: esquemaConsultaDeLoLiberable },
      preHandler,
      handler: controlador.liberable,
    });
    app.get(`${RUTA_DE_LA_ORDEN}/liberaciones/resoluciones`, {
      schema: { tags, params: esquemaParamsDeOrden, querystring: esquemaConsultaDeLasQueLiberan },
      preHandler,
      handler: controlador.queLiberan,
    });
    app.post(`${RUTA_DE_LA_ORDEN}/liberaciones`, {
      schema: { tags, params: esquemaParamsDeOrden, body: esquemaLiberacion },
      preHandler,
      handler: controlador.solicitarLiberacion,
    });
  };
}

/** A qué órdenes se puede pasar lo retenido de una línea y pedirlo. */
function rutasDeReasignaciones(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'planilla.retenciones.solicitar_liberacion' });
    app.get(`${RUTA_DE_LA_ORDEN}/reasignable`, {
      schema: { tags, params: esquemaParamsDeOrden, querystring: esquemaConsultaDeLoReasignable },
      preHandler,
      handler: controlador.reasignable,
    });
    app.post(`${RUTA_DE_LA_ORDEN}/reasignaciones`, {
      schema: { tags, params: esquemaParamsDeOrden, body: esquemaReasignacion },
      preHandler,
      handler: controlador.solicitarReasignacion,
    });
  };
}

/** Ver las resoluciones de una orden, registrarlas y anular la que se escribió por error. */
function rutasDeResoluciones(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const editar = proteger({ permiso: 'planilla.descuentos.editar' });
    app.get(`${RUTA_DE_LA_ORDEN}/resoluciones`, {
      schema: { tags, params: esquemaParamsDeOrden },
      preHandler: proteger({ permiso: 'planilla.embargos.ver' }),
      handler: controlador.resoluciones,
    });
    app.post(`${RUTA_DE_LA_ORDEN}/resoluciones`, {
      schema: { tags, params: esquemaParamsDeOrden, body: esquemaResolucion },
      preHandler: editar,
      handler: controlador.registrarResolucion,
    });
    app.post('/planilla/resoluciones-de-embargos/:resolucionId/anular', {
      schema: { tags, params: esquemaParamsDeResolucion, body: esquemaMotivoDeAnulacion },
      preHandler: editar,
      handler: controlador.anularResolucion,
    });
  };
}

/** La lista y el detalle para decidir: quien ve embargos. */
function rutasDeLaBandeja(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaFiltroDeAutorizaciones },
      preHandler: proteger({ permiso: 'planilla.embargos.ver' }),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/:autorizacionId`, {
      schema: { tags, params: esquemaParamsDeAutorizacion },
      preHandler: proteger({ permiso: 'planilla.embargos.ver' }),
      handler: controlador.obtener,
    });
  };
}

function rutasDeAutorizaciones(controlador: EmbargosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(`${RUTA}/:autorizacionId/resolver`, {
      schema: { tags, params: esquemaParamsDeAutorizacion, body: esquemaDecision },
      preHandler: proteger({ permiso: 'planilla.embargos.autorizar' }),
      handler: controlador.resolver,
    });
    app.post(`${RUTA}/:autorizacionId/quitar`, {
      schema: { tags, params: esquemaParamsDeAutorizacion, body: esquemaMotivoDeAnulacion },
      preHandler: proteger({ permiso: 'planilla.retenciones.solicitar_liberacion' }),
      handler: controlador.quitarAutorizacion,
    });
    app.post(`${RUTA}/:autorizacionId/retirar`, {
      schema: { tags, params: esquemaParamsDeAutorizacion },
      // Quien pidió terminar o corregir puede no tener el permiso de solicitar liberaciones; la base deja retirar solo
      // a quien solicitó. Soporte nunca solicita, así que tampoco retira.
      preHandler: proteger({ permiso: 'planilla.embargos.ver', soporte: 'nunca' }),
      handler: controlador.retirar,
    });
  };
}
