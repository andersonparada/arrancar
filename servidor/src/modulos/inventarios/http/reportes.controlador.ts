import type { FastifyReply, FastifyRequest } from 'fastify';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CasoDeReporte } from '../aplicacion/reportes/dependencias-de-reportes.js';
import type { ExportarReporte } from '../aplicacion/reportes/exportar-reporte.js';
import { vistaDe } from './vista-de-la-solicitud.js';

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Cada reporte, para verlo y para llevarlo a Excel. Los filtros ya los validó la ruta con su esquema. */
export interface CasosDeUnReporte {
  ver: CasoDeReporte<never>;
  exportar: ExportarReporte<never>;
}

/** Traduce las peticiones HTTP de los reportes de Inventarios a casos de uso; no contiene reglas de negocio. */
export class ReportesControlador {
  constructor(private readonly casos: Readonly<Record<string, CasosDeUnReporte>>) {}

  ver = (clave: string) => (solicitud: FastifyRequest) =>
    this.casos[clave]!.ver.ejecutar(operadorDe(solicitud), solicitud.query as never, vistaDe(solicitud));

  exportar = (clave: string, archivo: string) => async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const contenido = await this.casos[clave]!.exportar.ejecutar(
      operadorDe(solicitud),
      solicitud.query as never,
      vistaDe(solicitud),
    );
    const fecha = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
    return respuesta
      .header('Content-Type', TIPO_EXCEL)
      .header('Content-Disposition', `attachment; filename="${archivo}-${fecha}.xlsx"`)
      .send(contenido);
  };
}
