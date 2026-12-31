import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  ConsultarNotasDeVenta,
  DescargarNotaDeVenta,
} from '../aplicacion/casos-uso/notas-de-venta/consultar-notas-de-venta.js';
import type {
  PedirNotaDeVenta,
  RevisarNotaDeVenta,
} from '../aplicacion/casos-uso/notas-de-venta/pedir-nota-de-venta.js';
import { CLASES_DE_NOTA_DE_VENTA } from '../dominio/nota-de-venta.js';

export interface CasosDeUsoDeNotasDeVenta {
  consultar: ConsultarNotasDeVenta;
  revisar: RevisarNotaDeVenta;
  pedir: PedirNotaDeVenta;
  descargar: DescargarNotaDeVenta;
}

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas/:ventaId/notas';
const conVenta = z.object({ ventaId: z.uuid() });
const conArchivo = conVenta.extend({ notaId: z.uuid(), tipo: z.enum(['pdf', 'xml']) });
const nota = z.object({
  clase: z.enum(CLASES_DE_NOTA_DE_VENTA),
  conceptoDeIngresoId: z.uuid(),
  monto: z
    .string()
    .regex(/^(?=.*[1-9])\d{1,12}(\.\d{1,2})?$/, 'Escriba un monto mayor que cero, con hasta dos decimales'),
  motivo: z.string().trim().min(5, 'Escriba el motivo (al menos 5 letras)').max(200),
  interes: z.boolean().default(false),
  lineaId: z.uuid().nullish(),
});
const notaPorPedir = nota.extend({ claveDeIdempotencia: z.uuid(), autorizacionId: z.uuid().nullish() });

/** El archivo certificado de una nota. */
function descarga(app: Parameters<FastifyPluginAsyncZod>[0], casos: CasosDeUsoDeNotasDeVenta): void {
  app.get(`${RUTA}/:notaId/:tipo`, {
    schema: { tags, params: conArchivo },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.ver' }),
    handler: async (solicitud, respuesta) => {
      const archivo = await casos.descargar.ejecutar(operadorDe(solicitud), solicitud.params);
      return respuesta
        .header('Content-Type', archivo.tipoMime)
        .header('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
        .send(archivo.contenido);
    },
  });
}

/** La ficha las lee con `ventas.ver`; pedirlas lleva su propio permiso. */
export function rutasDeNotasDeVenta(casos: CasosDeUsoDeNotasDeVenta): FastifyPluginAsyncZod {
  return async (app) => {
    const crear = proteger({ permiso: 'cuentas-por-cobrar.notas-de-venta.crear' });
    app.get(RUTA, {
      schema: { tags, params: conVenta },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.ver' }),
      handler: (solicitud) => casos.consultar.ejecutar(operadorDe(solicitud), solicitud.params.ventaId),
    });
    app.post(`${RUTA}/revisar`, {
      schema: { tags, params: conVenta, body: nota },
      preHandler: crear,
      handler: (solicitud) => casos.revisar.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params }),
    });
    app.post(RUTA, {
      schema: { tags, params: conVenta, body: notaPorPedir },
      preHandler: crear,
      handler: async (solicitud, respuesta) => {
        const pedido = { ...solicitud.body, ...solicitud.params };
        return respuesta.code(201).send(await casos.pedir.ejecutar(operadorDe(solicitud), pedido));
      },
    });
    descarga(app, casos);
  };
}
