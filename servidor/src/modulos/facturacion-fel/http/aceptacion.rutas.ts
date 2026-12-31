import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CruzarConLaSat } from '../aplicacion/casos-uso/aceptacion/cruzar-con-la-sat.js';
import type { MarcarAceptacion } from '../aplicacion/casos-uso/aceptacion/marcar-aceptacion.js';
import { esquemaParamsSolicitud } from './bandeja.esquemas-http.js';

const tags = ['Facturación electrónica'];
const RUTA = '/facturacion-fel';

/** Un rechazo siempre dice por qué: queda escrito junto a la factura. */
const esquemaMarca = z.discriminatedUnion('aceptacion', [
  z.object({ aceptacion: z.literal('aceptada') }),
  z.object({
    aceptacion: z.literal('rechazada'),
    motivo: z.string().trim().min(5, 'Escriba qué dice la SAT del rechazo.').max(300),
  }),
]);

export const rutasDeAceptacion =
  ({ cruzar, marcar }: { cruzar: CruzarConLaSat; marcar: MarcarAceptacion }): FastifyPluginAsyncZod =>
  async (app) => {
    const resolver = proteger({ permiso: 'facturacion-fel.solicitudes.resolver' });
    app.post(`${RUTA}/aceptacion/cruzar`, {
      schema: { tags },
      preHandler: resolver,
      handler: (peticion) => cruzar.ejecutar(operadorDe(peticion)),
    });
    app.post(`${RUTA}/solicitudes/:solicitudId/aceptacion`, {
      schema: { tags, params: esquemaParamsSolicitud, body: esquemaMarca },
      preHandler: resolver,
      handler: async (peticion, respuesta) => {
        const { body, params } = peticion;
        const motivo = body.aceptacion === 'rechazada' ? body.motivo : null;
        await marcar.ejecutar(operadorDe(peticion), {
          solicitudId: params.solicitudId,
          aceptacion: body.aceptacion,
          motivo,
        });
        return respuesta.status(204).send();
      },
    });
  };
