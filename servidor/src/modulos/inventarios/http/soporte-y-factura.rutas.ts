import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsLineaDeAjuste } from './ajustes.esquemas-http.js';
import type { SoporteYFacturaControlador } from './soporte-y-factura.controlador.js';
import {
  esquemaDebitoFiscal,
  esquemaSoportePosterior,
  esquemaSoportePosteriorEnCuerpo,
} from './soporte-y-factura.esquemas-http.js';

const tags = ['Inventarios'];
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Lo que llega después de aprobar lo pone quien aprueba: cambia la contabilidad del faltante. */
function rutasDelSoportePosterior(app: Aplicacion, controlador: SoporteYFacturaControlador) {
  const ruta = '/inventarios/ajustes/:ajusteId/lineas/:lineaId/soporte-posterior';
  const aprobar = proteger({ permiso: 'inventarios.ajustes.aprobar' });
  app.post(ruta, {
    schema: {
      tags,
      params: esquemaParamsLineaDeAjuste,
      querystring: esquemaSoportePosterior,
      consumes: ['multipart/form-data'],
    },
    preHandler: [aprobar, limitarSubidas(app)],
    handler: controlador.completarConArchivo,
  });
  app.put(ruta, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaSoportePosteriorEnCuerpo },
    preHandler: aprobar,
    handler: controlador.completar,
  });
}

export function rutasSoporteYFactura(controlador: SoporteYFacturaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDelSoportePosterior(app, controlador);
    app.get('/inventarios/ajustes/debito-fiscal', {
      schema: { tags, querystring: esquemaDebitoFiscal },
      preHandler: proteger({ permiso: 'inventarios.ajustes.crear' }),
      handler: controlador.debitoFiscal,
    });
  };
}
