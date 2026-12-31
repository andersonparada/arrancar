import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { DescartarNotaDeDevolucion } from '../aplicacion/casos-uso/rechazos-fel/descartar-nota-de-devolucion.js';
import type { DescartarNotaDeVenta } from '../aplicacion/casos-uso/rechazos-fel/descartar-nota-de-venta.js';
import type { EntenderAnulacionRechazada } from '../aplicacion/casos-uso/rechazos-fel/entender-anulacion-rechazada.js';

export interface CasosDeUsoDeRechazosFel {
  nota: DescartarNotaDeVenta;
  devolucion: DescartarNotaDeDevolucion;
  anulacion: EntenderAnulacionRechazada;
}

const tags = ['Ventas y cobros'];
const VENTA = '/cuentas-por-cobrar/ventas/:ventaId';
const conVenta = z.object({ ventaId: z.uuid() });
const conNota = conVenta.extend({ notaId: z.uuid() });
const motivo = z.string().trim().min(5, 'Escriba el motivo (al menos 5 letras)').max(200);

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** «No la voy a repetir», de una nota de débito o rebaja y de la nota de una devolución. */
function descartes(app: Aplicacion, casos: CasosDeUsoDeRechazosFel): void {
  app.post(`${VENTA}/notas/:notaId/descartar`, {
    schema: { tags, params: conNota, body: z.object({ motivo }) },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.notas-de-venta.crear' }),
    handler: async (solicitud, respuesta) => {
      await casos.nota.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
      return respuesta.code(204).send(null);
    },
  });
  app.post(`${VENTA}/devolucion-rechazada/descartar`, {
    schema: { tags, params: conVenta, body: z.object({ motivo, mercaderiaEnBodega: z.boolean() }) },
    preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.devolver' }),
    handler: async (solicitud, respuesta) => {
      await casos.devolucion.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
      return respuesta.code(204).send(null);
    },
  });
}

/** Lo que se hace con lo que rechazaron; cada ruta lleva el permiso de quien pudo pedirlo. */
export function rutasDeRechazosFel(casos: CasosDeUsoDeRechazosFel): FastifyPluginAsyncZod {
  return async (app) => {
    descartes(app, casos);
    app.post(`${VENTA}/anulacion-rechazada/entendido`, {
      schema: { tags, params: conVenta },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.anular' }),
      handler: async (solicitud, respuesta) => {
        await casos.anulacion.ejecutar(operadorDe(solicitud), solicitud.params);
        return respuesta.code(204).send(null);
      },
    });
  };
}
