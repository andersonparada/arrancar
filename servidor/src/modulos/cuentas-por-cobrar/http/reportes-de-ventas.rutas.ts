import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { rutasDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeReporte } from '../aplicacion/reportes-de-ventas/definicion-de-reporte.js';
import type { ReporteDeVentasDto } from '../dominio/reportes-de-ventas/reporte.js';
import { excelDeReporteDeVentas } from './excel-de-reporte-de-ventas.js';
import { limitesDeReportes } from './limite-de-reportes-de-cartera.js';
import { esquemaDeReporteDeVentas } from './reportes-de-ventas.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const PREFIJO = '/cuentas-por-cobrar/reportes';
const PERMISOS = 'cuentas-por-cobrar.reportes-de-ventas';
const tags = ['Ventas y cobros'];

/** Un reporte listo para publicar: su ruta, su título y su caso de uso. */
export interface ReporteDeVentas {
  ruta: string;
  titulo: string;
  /** Sin el prefijo del módulo. */
  permiso: string;
  ejecutar: (operador: Operador, solicitud: SolicitudDeReporte) => Promise<ReporteDeVentasDto>;
}

type Limites = ReturnType<typeof limitesDeReportes>;

function rutasDeUnReporte(app: Aplicacion, reporte: ReporteDeVentas, limites: Limites) {
  const ruta = `${PREFIJO}/${reporte.ruta}`;
  app.get(ruta, {
    schema: { tags, querystring: esquemaDeReporteDeVentas },
    preHandler: [proteger({ permiso: `cuentas-por-cobrar.${reporte.permiso}` }), limites.consultas],
    handler: (solicitud) => reporte.ejecutar(operadorDe(solicitud), solicitud.query as SolicitudDeReporte),
  });
  rutasDeIntercambio(app, {
    ruta,
    archivo: reporte.ruta,
    intercambio: excelDeReporteDeVentas<SolicitudDeReporte>(reporte.titulo, (operador, solicitud) =>
      reporte.ejecutar(operador, { ...solicitud, sinTope: true }),
    ),
    filtro: esquemaDeReporteDeVentas,
    permisos: { exportar: `${PERMISOS}.exportar` },
    guardiasDeExportar: [limites.exportaciones],
    fechaDelNombre: (consulta) => (typeof consulta['hasta'] === 'string' ? consulta['hasta'] : undefined),
  });
}

/** Los reportes de ventas y caja (§15.1): solo lectura, con su Excel y límite de solicitudes por usuario. */
export function rutasDeReportesDeVentas(reportes: ReporteDeVentas[]): FastifyPluginAsyncZod {
  return async (app) => {
    const limites = limitesDeReportes(app, 'de-ventas');
    for (const reporte of reportes) rutasDeUnReporte(app, reporte, limites);
  };
}
