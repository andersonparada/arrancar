import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { CATALOGO_DE_REPORTES } from '../aplicacion/reportes/catalogo-de-reportes.js';
import { limitarReportes } from './limite-de-reportes.js';
import type { ReportesControlador } from './reportes.controlador.js';
import { esquemaConsultaDeReporte } from './reportes.esquemas-http.js';

/** Los reportes que un usuario puede consultar por minuto (el costo es leer y armar el reporte). */
const CONSULTAS_POR_MINUTO = 60;
/** Las exportaciones por minuto: cada una arma un Excel y queda en la auditoría. */
const EXPORTACIONES_POR_MINUTO = 10;

const schema = { tags: ['Cultivos'], querystring: esquemaConsultaDeReporte };

/**
 * Los reportes de §13 (`/cultivos/reportes/<clave>` y `…/exportar`), uno por cada reporte del catálogo. Ver exige
 * `cultivos.reportes.ver`; exportar, `.exportar`. Los reportes de dinero piden además `cultivos.costos.ver`, y eso lo
 * valida el caso de uso (sin él, 403).
 */
export const rutasDeReportes =
  (controlador: ReportesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    for (const { clave } of CATALOGO_DE_REPORTES) {
      const ruta = `/cultivos/reportes/${clave}`;
      app.get(ruta, {
        schema,
        preHandler: [
          proteger({ permiso: 'cultivos.reportes.ver' }),
          limitarReportes(app, { clave: `consulta-${clave}`, maximo: CONSULTAS_POR_MINUTO }),
        ],
        handler: controlador.consultar(clave),
      });
      app.get(`${ruta}/exportar`, {
        schema,
        preHandler: [
          proteger({ permiso: 'cultivos.reportes.exportar' }),
          limitarReportes(app, { clave: `exportar-${clave}`, maximo: EXPORTACIONES_POR_MINUTO }),
        ],
        handler: controlador.exportar(clave),
      });
    }
  };
