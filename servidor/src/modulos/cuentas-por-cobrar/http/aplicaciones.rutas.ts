import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AplicacionesControlador } from './aplicaciones.controlador.js';
import {
  esquemaAplicarAbono,
  esquemaCorteDeSaldos,
  esquemaParamsDeAbono,
  esquemaParamsDeAplicacion,
  esquemaParamsDeCliente,
  esquemaParamsDeDocumentoDeAplicaciones,
  esquemaQuitarAplicacion,
} from './aplicaciones.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Aplicar un abono a cargos, quitar la aplicación, ver las aplicaciones de un documento y los saldos de un cliente. */
export function rutasDeAplicaciones(controlador: AplicacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(acciones(controlador));
  };
}

function lecturas(controlador: AplicacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.documentos.ver' });
    app.get('/cuentas-por-cobrar/documentos/:documentoId/aplicaciones', {
      schema: { tags, params: esquemaParamsDeDocumentoDeAplicaciones },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/cuentas-por-cobrar/clientes/:clienteId/saldos', {
      schema: { tags, params: esquemaParamsDeCliente, querystring: esquemaCorteDeSaldos },
      preHandler: ver,
      handler: controlador.saldos,
    });
  };
}

function acciones(controlador: AplicacionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const aplicar = proteger({ permiso: 'cuentas-por-cobrar.cobros.aplicar' });
    app.post('/cuentas-por-cobrar/abonos/:abonoId/aplicar', {
      schema: { tags, params: esquemaParamsDeAbono, body: esquemaAplicarAbono },
      preHandler: aplicar,
      handler: controlador.aplicar,
    });
    app.post('/cuentas-por-cobrar/aplicaciones-de-abonos/:aplicacionId/quitar', {
      schema: { tags, params: esquemaParamsDeAplicacion, body: esquemaQuitarAplicacion },
      preHandler: aplicar,
      handler: controlador.quitar,
    });
  };
}
