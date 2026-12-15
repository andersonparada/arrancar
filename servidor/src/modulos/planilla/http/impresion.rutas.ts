import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ImpresionControlador } from './impresion.controlador.js';
import { esquemaConsultaDeRecibosEnPdf } from './impresion.esquemas-http.js';
import { limitarImpresos } from './limite-de-impresos.js';
import { esquemaParamsPlanilla } from './planillas.esquemas-http.js';

const etiquetas = ['Planilla'];
const conId = { tags: etiquetas, params: esquemaParamsPlanilla };

/**
 * Recibos en PDF (`planilla.planillas.ver`) y reporte de la planilla del período (`planilla.reportes.ver` y `.exportar`).
 * Los tres exigen además ver montos y tienen límite de solicitudes por usuario (S17).
 */
export const rutasDeImpresion =
  (controlador: ImpresionControlador): FastifyPluginAsyncZod =>
  async (app) => {
    const reporte = '/planilla/reportes/planilla-del-periodo/:planillaId';
    app.get('/planilla/planillas/:planillaId/recibos.pdf', {
      schema: { ...conId, querystring: esquemaConsultaDeRecibosEnPdf },
      preHandler: [proteger({ permiso: 'planilla.planillas.ver' }), limitarImpresos(app, { clave: 'pdf', maximo: 10 })],
      handler: controlador.recibosEnPdf,
    });
    app.get(reporte, {
      schema: conId,
      preHandler: proteger({ permiso: 'planilla.reportes.ver' }),
      handler: controlador.reporte,
    });
    app.get(`${reporte}/exportar`, {
      schema: conId,
      preHandler: [
        proteger({ permiso: 'planilla.reportes.exportar' }),
        limitarImpresos(app, { clave: 'reporte', maximo: 10 }),
      ],
      handler: controlador.exportar,
    });
  };
