import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsDeDocumento } from './documentos.bajas.esquemas-http.js';
import type { PagosControlador } from './pagos.controlador.js';
import {
  esquemaAclarar,
  esquemaCorregir,
  esquemaDatosDelPago,
  esquemaFiltroDeComprasPagadas,
  esquemaParamsDePago,
  esquemaQuitar,
} from './pagos.esquemas-http.js';

const tags = ['Libro de compras'];
const DOCUMENTO = '/libro-de-compras/documentos/:documentoId';
const PAGO = '/libro-de-compras/pagos/:pagoId';

/**
 * «Ya se pagó» y «Ya me lo devolvió» usan el permiso de registrar; aclarar, corregir y quitar, el suyo. Funcionan aunque
 * la variable de la empresa se haya apagado después.
 */
export function rutasDePagos(controlador: PagosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const params = esquemaParamsDeDocumento;
    const ver = proteger({ permiso: 'libro-de-compras.documentos.ver' });
    app.get(`${DOCUMENTO}/pagos`, { schema: { tags, params }, preHandler: ver, handler: controlador.consultar });
    const crear = proteger({ permiso: 'libro-de-compras.documentos.crear' });
    const anotacion = { schema: { tags, params, body: esquemaDatosDelPago }, preHandler: crear };
    app.post(`${DOCUMENTO}/pagos`, { ...anotacion, handler: controlador.anotar('pago') });
    app.post(`${DOCUMENTO}/devoluciones`, { ...anotacion, handler: controlador.anotar('devolucion') });
    rutasDeCambios(app, controlador);
    app.get('/libro-de-compras/compras-pagadas', {
      schema: { tags, querystring: esquemaFiltroDeComprasPagadas },
      preHandler: proteger({ permiso: 'libro-de-compras.compras-pagadas.ver' }),
      handler: controlador.listar,
    });
  };
}

function rutasDeCambios(app: Parameters<FastifyPluginAsyncZod>[0], controlador: PagosControlador): void {
  const params = esquemaParamsDePago;
  const preHandler = proteger({ permiso: 'libro-de-compras.pagos.corregir' });
  app.post(`${PAGO}/aclarar`, {
    schema: { tags, params, body: esquemaAclarar },
    preHandler,
    handler: controlador.aclarar,
  });
  app.post(`${PAGO}/corregir`, {
    schema: { tags, params, body: esquemaCorregir },
    preHandler,
    handler: controlador.corregir,
  });
  app.post(`${PAGO}/quitar`, {
    schema: { tags, params, body: esquemaQuitar },
    preHandler,
    handler: controlador.quitar,
  });
}
