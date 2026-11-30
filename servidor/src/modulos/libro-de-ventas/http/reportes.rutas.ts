import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { ReporteControlador, type ReportePublicado } from './reportes.controlador.js';
import { esquemaConsultaDeReporte } from './reportes.esquemas-http.js';

const tags = ['Libro de ventas'];
const RAIZ = '/libro-de-ventas/reportes';

/**
 * Las rutas de los reportes de ventas: cada uno tiene `GET <ruta>` con `reportes.ver` y `GET <ruta>/exportar` con
 * `reportes.exportar`.
 */
export const rutasDeReportes =
  (reportes: ReportePublicado[]): FastifyPluginAsyncZod =>
  async (app) => {
    const ver = proteger({ permiso: 'libro-de-ventas.reportes.ver' });
    const exportar = proteger({ permiso: 'libro-de-ventas.reportes.exportar' });
    const schema = { tags, querystring: esquemaConsultaDeReporte };
    for (const publicado of reportes) {
      const controlador = new ReporteControlador(publicado);
      app.get(`${RAIZ}/${publicado.ruta}`, { schema, preHandler: ver, handler: controlador.consultar });
      app.get(`${RAIZ}/${publicado.ruta}/exportar`, { schema, preHandler: exportar, handler: controlador.exportar });
    }
  };
