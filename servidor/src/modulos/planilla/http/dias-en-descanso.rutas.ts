import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ResolverDiasEnDescanso } from '../aplicacion/casos-uso/planillas/resolver-dias-en-descanso.js';
import { esquemaArregloDeDiasEnDescanso } from './dias-en-descanso.esquemas-http.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import { esquemaParamsPlanilla } from './planillas.esquemas-http.js';

/** Resolver exige lo mismo que anotar novedades y calcular: no hay permisos nuevos (BONI-1). */
export function rutasDeDiasEnDescanso(caso: ResolverDiasEnDescanso): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/planilla/planillas/:planillaId/dias-en-descanso', {
      schema: { tags: ['Planilla'], params: esquemaParamsPlanilla, body: esquemaArregloDeDiasEnDescanso },
      preHandler: [
        proteger({ permiso: 'planilla.planillas.calcular' }),
        proteger({ permiso: 'planilla.novedades.crear' }),
      ],
      handler: (solicitud) =>
        caso.ejecutar(operadorDe(solicitud), {
          planillaId: solicitud.params.planillaId,
          solicitud: solicitud.body,
          vista: vistaDeMontosDe(solicitud),
        }),
    });
  };
}
