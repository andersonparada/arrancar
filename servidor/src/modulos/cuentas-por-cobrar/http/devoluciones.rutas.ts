import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DevolucionesControlador } from './devoluciones.controlador.js';
import {
  esquemaListarDevoluciones,
  esquemaMotivo,
  esquemaParamsDeId,
  esquemaRegistrarDevolucion,
} from './saldos.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Las devoluciones de saldos a favor. */
export function rutasDeDevoluciones(controlador: DevolucionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    app.post('/cuentas-por-cobrar/devoluciones', {
      schema: { tags, body: esquemaRegistrarDevolucion },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.devoluciones.crear' }),
      handler: controlador.registrar,
    });
    app.post('/cuentas-por-cobrar/devoluciones/:id/anular', {
      schema: { tags, params: esquemaParamsDeId, body: esquemaMotivo },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.devoluciones.anular' }),
      handler: controlador.anular,
    });
  };
}

function lecturas(controlador: DevolucionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.cobros.ver' });
    app.get('/cuentas-por-cobrar/devoluciones', {
      schema: { tags, querystring: esquemaListarDevoluciones },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/cuentas-por-cobrar/devoluciones/medios', {
      schema: { tags },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.devoluciones.crear' }),
      handler: controlador.medios,
    });
    app.get('/cuentas-por-cobrar/devoluciones/:id', {
      schema: { tags, params: esquemaParamsDeId },
      preHandler: ver,
      handler: controlador.obtener,
    });
  };
}
