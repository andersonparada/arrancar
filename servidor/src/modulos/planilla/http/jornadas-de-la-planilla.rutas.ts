import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ConsultarJornadasDeLaPlanilla } from '../aplicacion/casos-uso/planillas/consultar-jornadas-de-la-planilla.js';
import { esquemaParamsPlanilla } from './planillas.esquemas-http.js';

/** Lo de las cuadrillas en la ficha de la planilla (§39.12). */
export function rutasDeJornadasDeLaPlanilla(caso: ConsultarJornadasDeLaPlanilla): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/planilla/planillas/:planillaId/jornadas-de-cuadrilla', {
      schema: { tags: ['Planilla'], params: esquemaParamsPlanilla },
      preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
      handler: (solicitud) => {
        const puedeAprobar = contextoDe(solicitud).permisos.has('planilla.planillas.aprobar');
        return caso.ejecutar(operadorDe(solicitud), solicitud.params.planillaId, puedeAprobar);
      },
    });
  };
}
