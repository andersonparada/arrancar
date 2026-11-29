import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { DiferencialControlador } from './diferencial.controlador.js';
import { esquemaFiltroDelDiferencial, esquemaRangoPorRevisar } from './diferencial.esquemas-http.js';

const RUTA = '/multimoneda/diferencial';

/** «Diferencial cambiario» y «Operaciones por revisar»: reportes de solo lectura, el primero con su Excel. */
export function rutasDelDiferencial(
  controlador: DiferencialControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: ['Multimoneda'], querystring: esquemaFiltroDelDiferencial },
      preHandler: proteger({ permiso: 'multimoneda.diferencial.ver' }),
      handler: controlador.reporte,
    });
    app.get(`${RUTA}/por-revisar`, {
      schema: { tags: ['Multimoneda'], querystring: esquemaRangoPorRevisar },
      preHandler: proteger({ permiso: 'multimoneda.diferencial.ver' }),
      handler: controlador.porRevisar,
    });
    rutasDeIntercambio(app, {
      ruta: RUTA,
      archivo: 'diferencial-cambiario',
      permisos: { exportar: 'multimoneda.diferencial.exportar' },
      intercambio,
      filtro: esquemaFiltroDelDiferencial,
    });
  };
}
