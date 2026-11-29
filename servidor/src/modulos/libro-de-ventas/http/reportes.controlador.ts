import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { SolicitudDeReporte } from '../aplicacion/casos-uso/reportes/definicion-de-reporte.js';
import type { ConsultaDeReporteSolicitada } from './reportes.esquemas-http.js';

/** Un reporte ya compuesto: su ruta y las dos cosas que se le piden. */
export interface ReportePublicado {
  ruta: string;
  consultar: { ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<unknown> };
  exportar: {
    ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<{ nombre: string; contenido: Buffer }>;
  };
}

type Solicitud = FastifyRequest<{ Querystring: ConsultaDeReporteSolicitada }>;

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Traduce las peticiones HTTP de un reporte a sus casos de uso; no contiene reglas de negocio. */
export class ReporteControlador {
  constructor(private readonly reporte: ReportePublicado) {}

  consultar = (solicitud: Solicitud) => this.reporte.consultar.ejecutar(operadorDe(solicitud), solicitud.query);

  exportar = async (solicitud: Solicitud, respuesta: FastifyReply) => {
    const { nombre, contenido } = await this.reporte.exportar.ejecutar(operadorDe(solicitud), solicitud.query);
    return respuesta
      .header('Content-Type', TIPO_EXCEL)
      .header('Content-Disposition', `attachment; filename="${nombre}"`)
      .send(contenido);
  };
}
