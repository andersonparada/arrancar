import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { VerRevisionDeLaPlanilla } from '../aplicacion/casos-uso/planillas/ver-revision-de-la-planilla.js';
import { esquemaParamsPlanilla } from './planillas.esquemas-http.js';

/** Lo que se avisa en la ficha de una planilla calculada y en la ventana de aprobar. */
export function rutasDeRevisionDeLaPlanilla(caso: VerRevisionDeLaPlanilla): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/planilla/planillas/:planillaId/revision', {
      schema: { tags: ['Planilla'], params: esquemaParamsPlanilla },
      preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
      handler: (solicitud) =>
        caso.ejecutar(operadorDe(solicitud), solicitud.params.planillaId, {
          verMontos: contextoDe(solicitud).permisos.has('planilla.montos.ver'),
        }),
    });
  };
}
