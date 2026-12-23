import { type z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { rutasDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { excelDeReporte, type HojaDeReporte } from './excel-de-reporte-de-cartera.js';
import { limitesDeReportes } from './limite-de-reportes-de-cartera.js';

const tags = ['Ventas y cobros'];
const PERMISOS = 'cuentas-por-cobrar.reportes-de-cartera';

export interface ReporteDeEfectivo<Filtro> {
  /** El último tramo de la ruta y el nombre del archivo. */
  nombre: string;
  titulo: string;
  filtro: z.ZodObject;
  ver: (operador: Operador, filtro: Filtro) => Promise<unknown>;
  hoja: (operador: Operador, filtro: Filtro) => Promise<HojaDeReporte>;
}

/** Un reporte del dinero sin caja ni banco: consulta y Excel con los permisos y límites de los de cartera. */
export function rutasDeReporteDeEfectivo<Filtro>(reporte: ReporteDeEfectivo<Filtro>): FastifyPluginAsyncZod {
  return async (app) => {
    const limites = limitesDeReportes(app, reporte.nombre);
    const ruta = `/cuentas-por-cobrar/reportes/${reporte.nombre}`;
    app.get(ruta, {
      schema: { tags, querystring: reporte.filtro },
      preHandler: [proteger({ permiso: `${PERMISOS}.ver` }), limites.consultas],
      handler: (solicitud) => reporte.ver(operadorDe(solicitud), solicitud.query as Filtro),
    });
    rutasDeIntercambio(app, {
      ruta,
      archivo: reporte.nombre,
      intercambio: excelDeReporte<Filtro>(reporte.titulo, reporte.hoja),
      filtro: reporte.filtro,
      permisos: { exportar: `${PERMISOS}.exportar` },
      guardiasDeExportar: [limites.exportaciones],
    });
  };
}
