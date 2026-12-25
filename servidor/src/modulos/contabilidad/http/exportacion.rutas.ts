import type { RouteHandlerMethod } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { ZodType } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaFiltroDeUnRango, esquemaFiltroDelBalanceGeneral } from './estados.esquemas-http.js';
import type { ExportacionControlador } from './exportacion.controlador.js';
import { limitarExportaciones } from './limite-de-exportaciones.js';
import { esquemaFiltroDelBalance, esquemaFiltroDelDiario, esquemaFiltroDelMayor } from './reportes.esquemas-http.js';

const tags = ['Contabilidad'];
const RUTA = '/contabilidad/reportes';

/** Cada reporte: su dirección, el esquema de sus filtros (el de la pantalla) y quién lo contesta. */
const reportesDe = (controlador: ExportacionControlador): ReadonlyArray<[string, ZodType, RouteHandlerMethod]> => [
  ['diario', esquemaFiltroDelDiario, controlador.diario as RouteHandlerMethod],
  ['mayor', esquemaFiltroDelMayor, controlador.mayor as RouteHandlerMethod],
  ['balance-de-comprobacion', esquemaFiltroDelBalance, controlador.balance as RouteHandlerMethod],
  ['balance-general', esquemaFiltroDelBalanceGeneral, controlador.balanceGeneral as RouteHandlerMethod],
  ['estado-de-resultados', esquemaFiltroDeUnRango, controlador.resultados as RouteHandlerMethod],
];

/**
 * Los cinco reportes en Excel. Piden `reportes.exportar` y también `reportes.ver`: ver no da derecho a llevárselo, ni
 * exportar a sacar lo que no se ve en pantalla.
 */
export function rutasExportacion(controlador: ExportacionControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = [
      proteger({ permiso: 'contabilidad.reportes.exportar' }),
      proteger({ permiso: 'contabilidad.reportes.ver' }),
      limitarExportaciones(app),
    ].flat();
    for (const [ruta, querystring, handler] of reportesDe(controlador)) {
      app.get(`${RUTA}/${ruta}/exportar`, {
        schema: { tags, querystring },
        preHandler,
        handler,
      });
    }
  };
}
