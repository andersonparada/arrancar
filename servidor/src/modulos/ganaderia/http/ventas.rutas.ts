import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaAnulacion } from './compras.esquemas-http.js';
import type { DocumentosDeRespaldoControlador } from './documentos-de-respaldo.controlador.js';
import { rutasDeDocumentosDe } from './documentos-de-respaldo.rutas.js';
import { limitarSeries } from './limite-de-series.js';
import type { VentasControlador } from './ventas.controlador.js';
import {
  esquemaDocumentosParaLigar,
  esquemaFiltroDeVentas,
  esquemaLigaDeVenta,
  esquemaParamsVenta,
  esquemaVenta,
} from './ventas.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/ventas';
const conId = { tags: etiquetas, params: esquemaParamsVenta };

type App = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeLecturaYAlta(app: App, controlador: VentasControlador): void {
  const ver = proteger({ permiso: 'ganaderia.ventas.ver' });
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDeVentas },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/:ventaId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaVenta },
    preHandler: [proteger({ permiso: 'ganaderia.ventas.crear' }), limitarSeries(app)],
    handler: controlador.registrar,
  });
}

function rutasDeCambios(app: App, controlador: VentasControlador): void {
  const ligar = proteger({ permiso: 'ganaderia.ventas.ligar' });
  app.get(`${RUTA}/:ventaId/documentos-para-ligar`, {
    schema: { ...conId, querystring: esquemaDocumentosParaLigar },
    preHandler: ligar,
    handler: controlador.paraLigar,
  });
  app.post(`${RUTA}/:ventaId/documento`, {
    schema: { ...conId, body: esquemaLigaDeVenta },
    preHandler: ligar,
    handler: controlador.ligar,
  });
  app.delete(`${RUTA}/:ventaId/documento`, { schema: conId, preHandler: ligar, handler: controlador.desligar });
  app.post(`${RUTA}/:ventaId/anulacion`, {
    schema: { ...conId, body: esquemaAnulacion },
    preHandler: proteger({ permiso: 'ganaderia.ventas.anular' }),
    handler: controlador.anular,
  });
}

/** Registrar es `.crear` y va en serie; ligar o desligar el documento y sus respaldos es `.ligar`; anular es `.anular`. */
export function rutasVentas(
  controlador: VentasControlador,
  documentos: DocumentosDeRespaldoControlador,
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLecturaYAlta(app, controlador);
    rutasDeCambios(app, controlador);
    rutasDeDocumentosDe(app, documentos, {
      ruta: `${RUTA}/:ventaId`,
      tipo: 'venta',
      ver: 'ganaderia.ventas.ver',
      escribir: 'ganaderia.ventas.ligar',
    });
  };
}
