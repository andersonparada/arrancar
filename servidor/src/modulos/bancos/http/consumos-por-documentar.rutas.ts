import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ReporteDeConsumosPorDocumentar } from '../aplicacion/casos-uso/consumos/reporte-de-consumos-por-documentar.js';
import {
  esquemaFiltroDeConsumosPorDocumentar,
  type FiltroDeConsumosPorDocumentarSolicitado,
} from './consumos-por-documentar.http.js';

const RUTA = '/bancos/consumos-por-documentar';
/** Solo exportar (es reporte, no se importa). */
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'consumos-por-documentar',
  permisos: { exportar: 'bancos.consumos-por-documentar.exportar' },
};

/** Reporte «Consumos de tarjeta por documentar» (Bancos → Reportes) y su Excel. */
export function rutasConsumosPorDocumentar(
  reporte: ReporteDeConsumosPorDocumentar,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: ['Bancos'], querystring: esquemaFiltroDeConsumosPorDocumentar },
      preHandler: proteger({ permiso: 'bancos.consumos-por-documentar.ver' }),
      handler: (solicitud: FastifyRequest<{ Querystring: FiltroDeConsumosPorDocumentarSolicitado }>) =>
        reporte.ejecutar(operadorDe(solicitud), solicitud.query),
    });
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio, filtro: esquemaFiltroDeConsumosPorDocumentar });
  };
}
