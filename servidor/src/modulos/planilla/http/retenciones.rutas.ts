import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { RetencionesControlador } from './retenciones.controlador.js';

const tags = ['Planilla'];
const RETENCIONES = '/planilla/retenciones';

/** Lo retenido para terceros y su entrega (§43). */
export function rutasDeRetenciones(controlador: RetencionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RETENCIONES, {
      schema: { tags },
      preHandler: proteger({ permiso: 'planilla.retenciones.ver' }),
      handler: controlador.listar,
    });
  };
}
