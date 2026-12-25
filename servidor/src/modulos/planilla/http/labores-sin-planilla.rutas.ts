import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ContarLaboresSinPlanilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/labores-sin-planilla.js';
import { vistaDeMontosDe } from './planillas.controlador.js';

/** El aviso de las labores de meses anteriores sin planilla aprobada; el monto, solo para quien ve montos. */
export function rutasDeLaboresSinPlanilla(contador: ContarLaboresSinPlanilla): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/planilla/labores-sin-planilla', {
      schema: { tags: ['Planilla'] },
      preHandler: proteger({ permiso: 'planilla.planillas.ver' }),
      handler: (solicitud) => contador.delMesAnterior(operadorDe(solicitud), vistaDeMontosDe(solicitud).verMontos),
    });
  };
}
