import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  ConsultarFacturaElectronica,
  DescargarFacturaElectronica,
} from '../aplicacion/casos-uso/factura-electronica/consultar-factura-electronica.js';
import type { ConsultarAnulacionesPasadas } from '../aplicacion/casos-uso/factura-electronica/consultar-anulaciones-pasadas.js';
import type { DescargarNotaDeDevolucion } from '../aplicacion/casos-uso/factura-electronica/descargar-nota-de-devolucion.js';
import type { ArchivoDeFactura } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { ListarEscenariosDeExencion } from '../aplicacion/casos-uso/factura-electronica/listar-escenarios-de-exencion.js';

export interface CasosDeUsoDeFacturaElectronica {
  consultar: ConsultarFacturaElectronica;
  descargar: DescargarFacturaElectronica;
  descargarNota: DescargarNotaDeDevolucion;
  exenciones: ListarEscenariosDeExencion;
  anulacionesPasadas: ConsultarAnulacionesPasadas;
}

const etiquetas = ['Ventas y cobros'];
const DE_LA_VENTA = '/cuentas-por-cobrar/ventas/:ventaId/factura-electronica';
const DEL_MOSTRADOR = '/cuentas-por-cobrar/mostrador/ventas/:ventaId/factura-electronica';
const conVenta = z.object({ ventaId: z.uuid() });
const conArchivo = conVenta.extend({ tipo: z.enum(['pdf', 'xml']) });
const conNota = conArchivo.extend({ tramiteId: z.uuid() });
const comoSeAbre = z.object({ para: z.literal('imprimir').optional() });

/**
 * Para imprimir, el PDF se muestra dentro de un marco de la propia app (la política de contenido no admite `blob:`);
 * en los demás casos se descarga. El XML siempre se descarga.
 */
const disposicionDe = (solicitud: FastifyRequest, tipoMime: string): 'inline' | 'attachment' => {
  const { para } = solicitud.query as z.output<typeof comoSeAbre>;
  return para === 'imprimir' && tipoMime === 'application/pdf' ? 'inline' : 'attachment';
};

const entregar = (solicitud: FastifyRequest, respuesta: FastifyReply, archivo: ArchivoDeFactura) =>
  respuesta
    .header('Content-Type', archivo.tipoMime)
    .header('Content-Disposition', `${disposicionDe(solicitud, archivo.tipoMime)}; filename="${archivo.nombre}"`)
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(archivo.contenido);

const descargar =
  (casos: CasosDeUsoDeFacturaElectronica, soloPropia: boolean) =>
  async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const params = solicitud.params as z.output<typeof conArchivo>;
    const archivo = await casos.descargar.ejecutar(operadorDe(solicitud), { ...params, soloPropia });
    return entregar(solicitud, respuesta, archivo);
  };

/** El PDF o el XML de la nota de una devolución. */
function notas(app: Parameters<FastifyPluginAsyncZod>[0], casos: CasosDeUsoDeFacturaElectronica): void {
  app.get('/cuentas-por-cobrar/ventas/:ventaId/notas-de-devolucion/:tramiteId/:tipo', {
    schema: { tags: etiquetas, params: conNota, querystring: comoSeAbre },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.ver' }),
    handler: async (solicitud, respuesta) => {
      const archivo = await casos.descargarNota.ejecutar(operadorDe(solicitud), solicitud.params);
      return entregar(solicitud, respuesta, archivo);
    },
  });
}

/** La base legal de cada exención, para el formulario de productos. */
function exenciones(app: Parameters<FastifyPluginAsyncZod>[0], casos: CasosDeUsoDeFacturaElectronica): void {
  app.get('/cuentas-por-cobrar/productos/escenarios-de-exencion', {
    schema: { tags: etiquetas },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.productos.ver' }),
    handler: (solicitud) => casos.exenciones.ejecutar(operadorDe(solicitud)),
  });
}

/** El aviso al dueño de las anulaciones de ventas de días anteriores. */
function anulacionesPasadas(app: Parameters<FastifyPluginAsyncZod>[0], casos: CasosDeUsoDeFacturaElectronica): void {
  app.get('/cuentas-por-cobrar/factura-electronica/anulaciones-de-dias-anteriores', {
    schema: { tags: etiquetas },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.reportes-de-ventas.ver' }),
    handler: (solicitud) => casos.anulacionesPasadas.ejecutar(operadorDe(solicitud)),
  });
}

/** La ficha la lee con `ventas.ver`; el mostrador, con solo `ventas.crear`, la de lo que vendió quien pregunta. */
export function rutasFacturaElectronica(casos: CasosDeUsoDeFacturaElectronica): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.ventas.ver' });
    const vender = proteger({ permiso: 'cuentas-por-cobrar.ventas.crear' });
    exenciones(app, casos);
    notas(app, casos);
    anulacionesPasadas(app, casos);
    app.get(`${DE_LA_VENTA}/:tipo`, {
      schema: { tags: etiquetas, params: conArchivo, querystring: comoSeAbre },
      preHandler: ver,
      handler: descargar(casos, false),
    });
    app.get(DEL_MOSTRADOR, {
      schema: { tags: etiquetas, params: conVenta },
      preHandler: vender,
      handler: (solicitud) =>
        casos.consultar.ejecutar(operadorDe(solicitud), { ...solicitud.params, soloPropia: true }),
    });
    app.get(`${DEL_MOSTRADOR}/:tipo`, {
      schema: { tags: etiquetas, params: conArchivo, querystring: comoSeAbre },
      preHandler: vender,
      handler: descargar(casos, true),
    });
  };
}
