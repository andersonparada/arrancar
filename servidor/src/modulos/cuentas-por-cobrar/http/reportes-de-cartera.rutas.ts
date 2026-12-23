import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { limitesDeReportesDeCartera } from './limite-de-reportes-de-cartera.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const PREFIJO = '/cuentas-por-cobrar/reportes';
const PERMISOS = 'cuentas-por-cobrar.reportes-de-cartera';
const tags = ['Ventas y cobros'];

/** Un reporte: su ruta, el filtro, cómo responde la pantalla y cómo sale a Excel. */
export interface ReporteDeCartera {
  ruta: string;
  filtro: z.ZodType;
  consultar: (solicitud: never) => Promise<unknown>;
  excel: OpcionesDeIntercambio['intercambio'];
  /** El campo del filtro con la fecha que lleva el nombre del archivo (el corte o el final del período). */
  fecha: 'corte' | 'hasta';
}

type Limites = ReturnType<typeof limitesDeReportesDeCartera>;

function rutasDeUnReporte(app: Aplicacion, reporte: ReporteDeCartera, limites: Limites) {
  const { filtro, consultar, excel, fecha } = reporte;
  const ruta = `${PREFIJO}/${reporte.ruta}`;
  app.get(ruta, {
    schema: { tags, querystring: filtro },
    preHandler: [proteger({ permiso: `${PERMISOS}.ver` }), limites.consultas],
    handler: consultar as never,
  });
  rutasDeIntercambio(app, {
    ...{ ruta, archivo: reporte.ruta, intercambio: excel, filtro },
    permisos: { exportar: `${PERMISOS}.exportar` },
    guardiasDeExportar: [limites.exportaciones],
    fechaDelNombre: (consulta) => (typeof consulta[fecha] === 'string' ? (consulta[fecha] as string) : undefined),
  });
}

/** Los reportes de cartera (§14.2): solo lectura, con su Excel y límite de solicitudes por usuario. */
export function rutasDeReportesDeCartera(reportes: ReporteDeCartera[]): FastifyPluginAsyncZod {
  return async (app) => {
    const limites = limitesDeReportesDeCartera(app);
    for (const reporte of reportes) rutasDeUnReporte(app, reporte, limites);
  };
}
