import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { VentasControlador } from './ventas.controlador.js';
import {
  esquemaAnularVenta,
  esquemaEntregarVenta,
  esquemaParamsMostrador,
  esquemaParamsVenta,
  esquemaRegistrarVenta,
} from './ventas.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}` });

/** Lo que se hace antes de anular: revisar qué pasará y subir el acta o la denuncia de una merma (VCJ-4j). */
function antesDeAnular(app: Parameters<FastifyPluginAsyncZod>[0], controlador: VentasControlador): void {
  app.get(`${RUTA}/:ventaId/anulacion`, {
    schema: { tags: etiquetas, params: esquemaParamsVenta },
    preHandler: permiso('anular'),
    handler: controlador.paraAnular,
  });
  app.post(`${RUTA}/soportes-de-merma`, {
    schema: { tags: etiquetas, consumes: ['multipart/form-data'] },
    preHandler: [permiso('anular'), limitarSubidas(app)],
    handler: controlador.subirSoporte,
  });
}

/** Lo que se lee: las existencias del mostrador, la venta y sus recibos. */
function lecturas(controlador: VentasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/mostrador/:cajaId/existencias', {
      schema: { tags: etiquetas, params: esquemaParamsMostrador },
      preHandler: permiso('crear'),
      handler: controlador.existencias,
    });
    app.get('/cuentas-por-cobrar/mostrador/pedidos', {
      schema: { tags: etiquetas },
      preHandler: permiso('crear'),
      handler: controlador.pedidos,
    });
    app.get(`${RUTA}/:ventaId`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
    app.get(`${RUTA}/:ventaId/recibos`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta },
      preHandler: permiso('ver'),
      handler: controlador.recibos,
    });
  };
}

/**
 * Registrar, ver, entregar y anular ventas. Cada ruta exige el permiso de su acción; el caso de uso pide además los que
 * dependen de la caja, la forma y la fecha, y la segunda persona al anular.
 */
export function rutasVentas(controlador: VentasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    antesDeAnular(app, controlador);
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaRegistrarVenta },
      preHandler: permiso('crear'),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:ventaId/entregar`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaEntregarVenta },
      preHandler: permiso('crear'),
      handler: controlador.entregar,
    });
    app.post(`${RUTA}/:ventaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaAnularVenta },
      preHandler: permiso('anular'),
      handler: controlador.anular,
    });
  };
}
