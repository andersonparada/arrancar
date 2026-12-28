import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { VerResumenDeBono14 } from '../aplicacion/casos-uso/prestacion-anual/ver-resumen.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import { esquemaParamsDelResumen } from './prestacion-anual.esquemas-http.js';

/** El resumen de la prestación anual de un período (PL-20c); hoy solo el Bono 14. */
export function rutasDeLaPrestacionAnual(resumen: VerResumenDeBono14): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/planilla/prestaciones/bono_14/:periodo', {
      schema: { tags: ['Planilla'], params: esquemaParamsDelResumen },
      preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
      handler: (solicitud) =>
        resumen.ejecutar(operadorDe(solicitud), solicitud.params.periodo, vistaDeMontosDe(solicitud)),
    });
  };
}
