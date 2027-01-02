import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyRequest } from 'fastify';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsDeDocumento } from './documentos.bajas.esquemas-http.js';
import type { PagosControlador } from './pagos.controlador.js';
import {
  esquemaAclarar,
  esquemaCorregir,
  esquemaDatosDelPago,
  esquemaFiltroDeComprasPagadas,
  esquemaOpcionesDePago,
  esquemaParamsDePago,
  esquemaQuitar,
} from './pagos.esquemas-http.js';

const tags = ['Libro de compras'];
const DOCUMENTO = '/libro-de-compras/documentos/:documentoId';
const PAGO = '/libro-de-compras/pagos/:pagoId';

/** Quien anota un pago, quien lo aclara o corrige y quien anula una factura pagada hacen las mismas preguntas. */
const PERMISOS_QUE_PREGUNTAN_DEL_PAGO = [
  'libro-de-compras.documentos.crear',
  'libro-de-compras.pagos.aclarar',
  'libro-de-compras.pagos.corregir',
  'libro-de-compras.documentos.anular',
];

async function soloQuienContestaDelPago(solicitud: FastifyRequest): Promise<void> {
  const permisos = solicitud.contexto?.permisos;
  if (!PERMISOS_QUE_PREGUNTAN_DEL_PAGO.some((permiso) => permisos?.has(permiso))) throw new AccesoDenegado();
}

/**
 * «Ya se pagó» y «Ya me lo devolvió» usan el permiso de registrar; aclarar, el suyo; corregir y quitar, el de corregir.
 * Funcionan aunque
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
    app.get('/libro-de-compras/opciones-de-pago', {
      schema: { tags, querystring: esquemaOpcionesDePago },
      preHandler: [proteger({ modulo: 'libro-de-compras' }), soloQuienContestaDelPago],
      handler: controlador.opciones,
    });
    rutasDeLaLista(app, controlador);
  };
}

function rutasDeLaLista(app: Parameters<FastifyPluginAsyncZod>[0], controlador: PagosControlador): void {
  const schema = { tags, querystring: esquemaFiltroDeComprasPagadas };
  app.get('/libro-de-compras/compras-pagadas', {
    schema,
    preHandler: proteger({ permiso: 'libro-de-compras.compras-pagadas.ver' }),
    handler: controlador.listar,
  });
  app.get('/libro-de-compras/compras-pagadas/exportar', {
    schema,
    preHandler: proteger({ permiso: 'libro-de-compras.compras-pagadas.exportar' }),
    handler: controlador.exportar,
  });
}

function rutasDeCambios(app: Parameters<FastifyPluginAsyncZod>[0], controlador: PagosControlador): void {
  const params = esquemaParamsDePago;
  const preHandler = proteger({ permiso: 'libro-de-compras.pagos.corregir' });
  app.post(`${PAGO}/aclarar`, {
    schema: { tags, params, body: esquemaAclarar },
    preHandler: proteger({ permiso: 'libro-de-compras.pagos.aclarar' }),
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
