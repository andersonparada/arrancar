import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarPreguntaDeCostos } from '../aplicacion/casos-uso/costos/consultar-pregunta-de-costos.js';
import type { ContestarPreguntaDeCostos } from '../aplicacion/casos-uso/costos/contestar-pregunta-de-costos.js';

const etiquetas = ['Producción'];
const RUTA = '/produccion/pregunta-de-costos';
const esquemaRespuesta = z.strictObject({ incluir: z.boolean() });

export interface CasosDeUsoDeLaPregunta {
  consultar: ConsultarPreguntaDeCostos;
  contestar: ContestarPreguntaDeCostos;
}

export function rutasPreguntaDeCostos({ consultar, contestar }: CasosDeUsoDeLaPregunta): FastifyPluginAsyncZod {
  return async (app) => {
    const actualizar = proteger({ permiso: 'produccion.costos.actualizar' });

    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: actualizar,
      handler: (solicitud) => consultar.ejecutar(operadorDe(solicitud)),
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaRespuesta },
      preHandler: actualizar,
      handler: async (solicitud, respuesta) => {
        await contestar.ejecutar(operadorDe(solicitud), solicitud.body);
        return respuesta.status(204).send();
      },
    });
  };
}
