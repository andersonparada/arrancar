import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { CATALOGO_DE_REPORTES } from '../aplicacion/reportes/catalogo-de-reportes.js';
import { limitarReportes } from './limite-de-reportes.js';
import type { ReportesControlador } from './reportes.controlador.js';
import { esquemaConsultaDeReporte } from './reportes.esquemas-http.js';

/** Las consultas por minuto de un usuario, sumando todos los reportes (el costo es leer y armar cada uno). */
const CONSULTAS_POR_MINUTO = 60;
/** Las exportaciones por minuto, sumando todos los reportes: cada una arma un Excel y queda en la auditoría. */
const EXPORTACIONES_POR_MINUTO = 10;

const schema = { tags: ['Cultivos'], querystring: esquemaConsultaDeReporte };

/**
 * Los reportes de §13 (`/cultivos/reportes/<clave>` y `…/exportar`), uno por cada reporte del catálogo. Ver exige
 * `cultivos.reportes.ver`; exportar, `.exportar` y también `.ver` (nadie se lleva en Excel lo que no ve en pantalla).
 * Los reportes de dinero piden además `cultivos.costos.ver`, y eso lo valida el caso de uso (sin él, 403).
 */
export const rutasDeReportes =
  (controlador: ReportesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    const ver = proteger({ permiso: 'cultivos.reportes.ver' });
    const exportar = proteger({ permiso: 'cultivos.reportes.exportar' });
    const consultas = limitarReportes(app, { clave: 'consulta', maximo: CONSULTAS_POR_MINUTO });
    const exportaciones = limitarReportes(app, { clave: 'exportar', maximo: EXPORTACIONES_POR_MINUTO });
    for (const { clave } of CATALOGO_DE_REPORTES) {
      const ruta = `/cultivos/reportes/${clave}`;
      app.get(ruta, { schema, preHandler: [ver, consultas].flat(), handler: controlador.consultar(clave) });
      app.get(`${ruta}/exportar`, {
        schema,
        preHandler: [exportar, ver, exportaciones].flat(),
        handler: controlador.exportar(clave),
      });
    }
  };
