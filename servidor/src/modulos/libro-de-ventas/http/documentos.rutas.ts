import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { limiteDeRegistrosDeFacturas } from '../../core/compartido/composicion/limite-de-registros-de-facturas.js';
import type { DocumentosControlador } from './documentos.controlador.js';
import {
  esquemaAnulacionDeDocumento,
  esquemaDocumento,
  esquemaFechaDeTipos,
  esquemaVentasPorLigar,
  esquemaFiltroDeDocumentos,
  esquemaParamsDeDocumento,
  esquemaReflejoDeAnulacion,
} from './documentos.esquemas-http.js';

const tags = ['Libro de ventas'];
const RUTA = '/libro-de-ventas/documentos';

/**
 * Documentos de venta (§12 del diseño): la lista y la ficha exigen `documentos.ver`; registrar, `documentos.crear`;
 * anular, `documentos.anular`; reflejar la anulación de la SAT, `documentos.reflejar-anulacion-sat`; eliminar,
 * `documentos.eliminar`.
 */
export function rutasDeDocumentos(controlador: DocumentosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsulta(app, controlador);
    rutaDeRegistro(app, controlador);
    app.post(`${RUTA}/:documentoId/anular`, {
      schema: { tags, params: esquemaParamsDeDocumento, body: esquemaAnulacionDeDocumento },
      preHandler: proteger({ permiso: 'libro-de-ventas.documentos.anular' }),
      handler: controlador.anular,
    });
    app.post(`${RUTA}/:documentoId/reflejar-anulacion-sat`, {
      schema: { tags, params: esquemaParamsDeDocumento, body: esquemaReflejoDeAnulacion },
      preHandler: proteger({ permiso: 'libro-de-ventas.documentos.reflejar-anulacion-sat' }),
      handler: controlador.reflejarAnulacion,
    });
    app.delete(`${RUTA}/:documentoId`, {
      schema: { tags, params: esquemaParamsDeDocumento },
      preHandler: proteger({ permiso: 'libro-de-ventas.documentos.eliminar' }),
      handler: controlador.eliminar,
    });
  };
}

/** Registrar tiene límite de intentos sin guardar, porque responde si hay una venta con ese total (VCJ-9). */
function rutaDeRegistro(app: Parameters<FastifyPluginAsyncZod>[0], controlador: DocumentosControlador): void {
  const limite = limiteDeRegistrosDeFacturas(app);
  app.post(RUTA, {
    schema: { tags, body: esquemaDocumento },
    preHandler: [proteger({ permiso: 'libro-de-ventas.documentos.crear' }), limite.contar],
    onSend: limite.descontar,
    handler: controlador.registrar,
  });
}

/** La lista y la ficha exigen `documentos.ver`. */
function rutasDeConsulta(app: Parameters<FastifyPluginAsyncZod>[0], controlador: DocumentosControlador): void {
  const params = esquemaParamsDeDocumento;
  const ver = proteger({ permiso: 'libro-de-ventas.documentos.ver' });
  app.get(RUTA, {
    schema: { tags, querystring: esquemaFiltroDeDocumentos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RUTA}/tipos-de-factura`, {
    schema: { tags, querystring: esquemaFechaDeTipos },
    preHandler: proteger({ permiso: 'libro-de-ventas.documentos.crear' }),
    handler: controlador.tiposDeFactura,
  });
  app.get(`${RUTA}/ventas-por-ligar`, {
    schema: { tags, querystring: esquemaVentasPorLigar },
    preHandler: proteger({ permiso: 'libro-de-ventas.documentos.crear' }),
    handler: controlador.ventasPorLigar,
  });
  app.get(`${RUTA}/:documentoId`, { schema: { tags, params }, preHandler: ver, handler: controlador.obtener });
}
