import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarReporte, ExportarReporte } from '../aplicacion/casos-uso/reportes/reportes-de-planilla.js';
import type { ConsultaDeReporte } from './reportes.esquemas-http.js';
import { vistaDeMontosDe } from './planillas.controlador.js';

export interface CasosDeUsoDeReportes {
  consultar: ConsultarReporte;
  exportar: ExportarReporte;
}

type Solicitud = FastifyRequest<{ Querystring: ConsultaDeReporte }>;

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Los reportes de §13: un manejador por reporte, todos sin caché porque llevan datos de las personas. */
export class ReportesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeReportes) {}

  private solicitud = (clave: string, solicitud: Solicitud) => ({
    clave,
    desde: solicitud.query.desde,
    hasta: solicitud.query.hasta,
    soloAtrasados: solicitud.query.soloAtrasados,
    vista: vistaDeMontosDe(solicitud),
    verPagos: contextoDe(solicitud).permisos.has('planilla.pagos.ver'),
    verEmbargos: contextoDe(solicitud).permisos.has('planilla.embargos.ver'),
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
