import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarNotasRechazadas } from '../aplicacion/casos-uso/notas-rechazadas/consultar-notas-rechazadas.js';
import type { DecidirNotaRechazada } from '../aplicacion/casos-uso/notas-rechazadas/decidir-nota-rechazada.js';
import type { EmitirOtraNota } from '../aplicacion/casos-uso/notas-rechazadas/emitir-otra-nota.js';
import { DECISIONES_DE_NOTA_RECHAZADA, type OrigenDeNotaRechazada } from '../dominio/nota-rechazada-por-la-sat.js';

export interface CasosDeUsoDeNotasRechazadas {
  consultar: ConsultarNotasRechazadas;
  decidir: DecidirNotaRechazada;
  emitir: EmitirOtraNota;
}

const tags = ['Ventas y cobros'];
const VENTA = '/cuentas-por-cobrar/ventas/:ventaId';
const conVenta = z.object({ ventaId: z.uuid() });
const conNota = conVenta.extend({ id: z.uuid() });
const decision = z.object({
  decision: z.enum(DECISIONES_DE_NOTA_RECHAZADA),
  motivo: z.string().trim().min(5, 'Escriba el motivo (al menos 5 letras)').max(200),
  autorizacionId: z.uuid().nullish(),
});

/** Cada origen con el permiso de haber pedido esa nota. */
const ORIGENES: { origen: OrigenDeNotaRechazada; ruta: string; permiso: string }[] = [
  { origen: 'nota_de_venta', ruta: 'notas-rechazadas', permiso: 'cuentas-por-cobrar.notas-de-venta.crear' },
  { origen: 'devolucion', ruta: 'devoluciones-rechazadas', permiso: 'cuentas-por-cobrar.ventas.devolver' },
];

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];
type DeUnOrigen = (typeof ORIGENES)[number];

function rutaDeDecidir(app: Aplicacion, { decidir }: CasosDeUsoDeNotasRechazadas, deOrigen: DeUnOrigen): void {
  const { origen, ruta, permiso } = deOrigen;
  app.post(`${VENTA}/${ruta}/:id/decidir`, {
    schema: { tags, params: conNota, body: decision },
    preHandler: proteger({ permiso }),
    handler: async (solicitud, respuesta) => {
      await decidir.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params, origen });
      return respuesta.code(204).send();
    },
  });
}

function rutaDeEmitir(app: Aplicacion, { emitir }: CasosDeUsoDeNotasRechazadas, deOrigen: DeUnOrigen): void {
  const { origen, ruta, permiso } = deOrigen;
  app.post(`${VENTA}/${ruta}/:id/emitir`, {
    schema: { tags, params: conNota },
    preHandler: proteger({ permiso }),
    handler: async (solicitud, respuesta) => {
      await emitir.ejecutar(operadorDe(solicitud), { ...solicitud.params, origen });
      return respuesta.code(204).send();
    },
  });
}

export function rutasDeNotasRechazadas(casos: CasosDeUsoDeNotasRechazadas): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${VENTA}/notas-rechazadas`, {
      schema: { tags, params: conVenta },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.ventas.ver' }),
      handler: (solicitud) => casos.consultar.ejecutar(operadorDe(solicitud), solicitud.params.ventaId),
    });
    for (const origen of ORIGENES) {
      rutaDeDecidir(app, casos, origen);
      rutaDeEmitir(app, casos, origen);
    }
  };
}
