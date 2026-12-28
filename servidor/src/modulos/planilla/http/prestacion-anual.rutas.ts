import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { PrepararBono14 } from '../aplicacion/casos-uso/prestacion-anual/preparar-bono-14.js';
import type { VerResumenDeBono14 } from '../aplicacion/casos-uso/prestacion-anual/ver-resumen.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import { esquemaParamsDelResumen, esquemaPreparacion } from './prestacion-anual.esquemas-http.js';

export interface CasosDeUsoDeLaPrestacion {
  resumen: VerResumenDeBono14;
  preparar: PrepararBono14;
}

/** El resumen y la preparación de la prestación anual de un período (PL-20c); hoy solo el Bono 14. */
export function rutasDeLaPrestacionAnual({ resumen, preparar }: CasosDeUsoDeLaPrestacion): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/planilla/prestaciones/bono_14/:periodo', {
      schema: { tags: ['Planilla'], params: esquemaParamsDelResumen },
      preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
      handler: (solicitud) =>
        resumen.ejecutar(operadorDe(solicitud), solicitud.params.periodo, vistaDeMontosDe(solicitud)),
    });
    app.post('/planilla/prestaciones/bono_14', {
      schema: { tags: ['Planilla'], body: esquemaPreparacion },
      preHandler: proteger({ permiso: 'planilla.planillas.crear' }),
      handler: (solicitud) => {
        const puedeCalcular = contextoDe(solicitud).permisos.has('planilla.planillas.calcular');
        const vista = { ...vistaDeMontosDe(solicitud), puedeCalcular };
        return preparar.ejecutar(operadorDe(solicitud), solicitud.body, vista);
      },
    });
  };
}
