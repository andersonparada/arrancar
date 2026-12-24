import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarReporte, ExportarReporte } from '../aplicacion/casos-uso/reportes/reportes-de-cultivos.js';
import type { ConsultaDeReporte } from './reportes.esquemas-http.js';
import { vistaDeReportesDe } from './vista-de-reportes.js';

export interface CasosDeUsoDeReportes {
  consultar: ConsultarReporte;
  exportar: ExportarReporte;
}

type Solicitud = FastifyRequest<{ Querystring: ConsultaDeReporte }>;

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Los reportes de §13: un manejador por reporte, todos sin caché porque llevan datos de la finca y de sus trabajadores. */
export class ReportesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeReportes) {}

  private solicitud = (clave: string, solicitud: Solicitud) => ({
    clave,
    desde: solicitud.query.desde,
    hasta: solicitud.query.hasta,
    cicloId: solicitud.query.cicloId,
    vista: vistaDeReportesDe(solicitud),
  });

  consultar = (clave: string) => async (solicitud: Solicitud, respuesta: FastifyReply) => {
    const reporte = await this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), this.solicitud(clave, solicitud));
    return respuesta.header('Cache-Control', 'private, no-store').send(reporte);
  };

  exportar = (clave: string) => async (solicitud: Solicitud, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.exportar.ejecutar(operadorDe(solicitud), this.solicitud(clave, solicitud));
    return respuesta
      .header('Content-Type', TIPO_EXCEL)
      .header('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };
}
