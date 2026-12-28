import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { decimalObligatorio, fechaObligatoria, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { RevisarPagoDePrestacion } from '../aplicacion/casos-uso/novedades/revisar-pago-de-prestacion.js';
import { esquemaParamsPlanilla } from './planillas.esquemas-http.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

const esquemaDelPago = z.object({
  trabajadorId: idObligatorio(),
  conceptoId: idObligatorio(),
  fecha: fechaObligatoria(),
  monto: decimalObligatorio(2),
  periodoDePrestacion: fechaObligatoria(),
});

/** Los avisos del pago que se está escribiendo. Va por POST para que el monto no quede en la dirección. */
export function rutasDeAvisosDePrestacion(caso: RevisarPagoDePrestacion): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/planilla/planillas/:planillaId/aviso-de-prestacion', {
      schema: { tags: ['Planilla'], params: esquemaParamsPlanilla, body: esquemaDelPago },
      preHandler: proteger({ permiso: 'planilla.novedades.crear' }),
      handler: (solicitud) =>
        caso.ejecutar(operadorDe(solicitud), {
          planillaId: solicitud.params.planillaId,
          pago: solicitud.body,
          vista: { verMontos: contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS) },
        }),
    });
  };
}
