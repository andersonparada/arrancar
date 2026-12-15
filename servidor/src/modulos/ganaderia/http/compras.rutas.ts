import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ComprasControlador } from './compras.controlador.js';
import {
  esquemaAnulacion,
  esquemaCompra,
  esquemaFiltroDeCompras,
  esquemaFiltroDeLineasDelLibro,
  esquemaLineasDeCompra,
  esquemaParamsCompra,
  esquemaParamsLineaDeCompra,
} from './compras.esquemas-http.js';
import type { DocumentosDeRespaldoControlador } from './documentos-de-respaldo.controlador.js';
import { rutasDeDocumentosDe } from './documentos-de-respaldo.rutas.js';
import { limitarSeries } from './limite-de-series.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/compras';
const conId = { tags: etiquetas, params: esquemaParamsCompra };

type App = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLecturaYAlta(app: App, controlador: ComprasControlador): void {
  const ver = proteger({ permiso: 'ganaderia.compras.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeCompras },
    preHandler: ver,
    handler: controlador.listar,
  });
  // Va antes de `/:compraId`. Muestra proveedor y total de cualquier factura: pide también `.ver` de compras y del Libro.
  app.get(`${RUTA}/lineas-del-libro`, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeLineasDelLibro },
    preHandler: [
      proteger({ permiso: 'ganaderia.compras.editar' }),
      proteger({ permiso: 'ganaderia.compras.ver' }),
      proteger({ permiso: 'libro-de-compras.documentos.ver' }),
    ],
    handler: controlador.lineasDelLibro,
  });
  app.get(`${RUTA}/:compraId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaCompra },
    preHandler: [proteger({ permiso: 'ganaderia.compras.crear' }), limitarSeries(app)],
    handler: controlador.registrar,
  });
}

function rutasDeCambios(app: App, controlador: ComprasControlador): void {
  const editar = proteger({ permiso: 'ganaderia.compras.editar' });
  app.post(`${RUTA}/:compraId/lineas`, {
    schema: { ...conId, body: esquemaLineasDeCompra },
    preHandler: editar,
    handler: controlador.ligarLineas,
  });
  app.delete(`${RUTA}/:compraId/lineas/:lineaId`, {
    schema: { tags: etiquetas, params: esquemaParamsLineaDeCompra },
    preHandler: editar,
    handler: controlador.quitarLinea,
  });
  app.post(`${RUTA}/:compraId/anulacion`, {
    schema: { ...conId, body: esquemaAnulacion },
    preHandler: proteger({ permiso: 'ganaderia.compras.anular' }),
    handler: controlador.anular,
  });
}

/** Registrar es `.crear` y va en serie (hasta 1,000 animales); ligar líneas y documentos es `.editar`; anular es `.anular`. */
export function rutasCompras(
  controlador: ComprasControlador,
  documentos: DocumentosDeRespaldoControlador,
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLecturaYAlta(app, controlador);
    rutasDeCambios(app, controlador);
    rutasDeDocumentosDe(app, documentos, {
      ruta: `${RUTA}/:compraId`,
      tipo: 'compra',
      ver: 'ganaderia.compras.ver',
      escribir: 'ganaderia.compras.editar',
    });
  };
}
