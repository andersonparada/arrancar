import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { CATALOGO_DE_REPORTES } from '../aplicacion/reportes/catalogo-de-reportes.js';
import { limitarImpresos } from './limite-de-impresos.js';
import type { ReportesControlador } from './reportes.controlador.js';
import { esquemaConsultaDeReporte } from './reportes.esquemas-http.js';

const schema = { tags: ['Planilla'], querystring: esquemaConsultaDeReporte };

/**
 * Los reportes de §13 (`/planilla/reportes/<clave>` y `…/exportar`), uno por cada reporte del catálogo. Ver exige
 * `planilla.reportes.ver`; exportar, `.exportar` y un límite de 10 por minuto por usuario (S17). Los que son dinero
 * piden además ver montos, y eso lo valida el caso de uso.
 */
export const rutasDeReportes =
  (controlador: ReportesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    for (const { clave } of CATALOGO_DE_REPORTES) {
      const ruta = `/planilla/reportes/${clave}`;
      app.get(ruta, {
        schema,
        preHandler: proteger({ permiso: 'planilla.reportes.ver' }),
        handler: controlador.consultar(clave),
      });
      app.get(`${ruta}/exportar`, {
        schema,
        preHandler: [
          proteger({ permiso: 'planilla.reportes.exportar' }),
          limitarImpresos(app, { clave: `reporte-${clave}`, maximo: 10 }),
        ],
        handler: controlador.exportar(clave),
      });
    }
  };
