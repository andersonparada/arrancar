import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { HorariosCortosControlador } from './horarios-cortos.controlador.js';
import * as esquemas from './horarios-cortos.esquemas-http.js';

const RUTA = '/planilla/horarios-cortos';
const etiquetas = ['Planilla'];

export function rutasHorariosCortos(controlador: HorariosCortosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeHorarios },
      preHandler: proteger({ permiso: 'planilla.horarios-cortos.ver' }),
      handler: controlador.consultar,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemas.esquemaHorario },
      preHandler: proteger({ permiso: 'planilla.horarios-cortos.crear' }),
      handler: controlador.definir,
    });
    app.post(`${RUTA}/:id/anular`, {
      schema: { tags: etiquetas, params: z.object({ id: z.uuid() }), body: esquemas.esquemaAnulacionDeHorario },
      preHandler: proteger({ permiso: 'planilla.horarios-cortos.anular' }),
      handler: controlador.anular,
    });
  };
}
