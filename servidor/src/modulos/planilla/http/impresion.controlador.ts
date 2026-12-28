import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GenerarConstanciasDeLiquidacion } from '../aplicacion/casos-uso/impresion/generar-constancias-de-liquidacion.js';
import type { GenerarCertificadoDeTrabajo } from '../aplicacion/casos-uso/impresion/generar-certificado-de-trabajo.js';
import type { GenerarRecibosEnPdf } from '../aplicacion/casos-uso/impresion/generar-recibos-en-pdf.js';
import type {
  ConsultarReporteDePlanilla,
  ExportarReporteDePlanilla,
} from '../aplicacion/casos-uso/impresion/reporte-de-la-planilla.js';
import type { GenerarConstanciasDeVacaciones } from '../aplicacion/casos-uso/impresion/generar-constancias-de-vacaciones.js';
import type { ParamsNovedad } from './novedades.esquemas-http.js';
import type { ArchivoGenerado } from '../aplicacion/dto/impresion.dto.js';
import type { ConsultaDeCertificado, ConsultaDeRecibosEnPdf, ParamsRelacion } from './impresion.esquemas-http.js';
import type { ParamsPlanilla } from './planillas.esquemas-http.js';
import { vistaDeMontosDe } from './planillas.controlador.js';

export interface CasosDeUsoDeImpresion {
  recibosEnPdf: GenerarRecibosEnPdf;
  constancias: GenerarConstanciasDeLiquidacion;
  certificado: GenerarCertificadoDeTrabajo;
  vacaciones: GenerarConstanciasDeVacaciones;
  reporte: ConsultarReporteDePlanilla;
  exportar: ExportarReporteDePlanilla;
}

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Todo lo que lleva salarios no se guarda en caché ni en el navegador ni en un intermediario. */
const enviar = (respuesta: FastifyReply, archivo: ArchivoGenerado, tipo: { mime: string; modo: string }) =>
  respuesta
    .header('Content-Type', tipo.mime)
    .header('Content-Disposition', `${tipo.modo}; filename="${archivo.nombre}"`)
    .header('Cache-Control', 'private, no-store')
    .send(archivo.contenido);

/** Recibos en PDF y reporte de la planilla; traduce HTTP a casos de uso sin reglas de negocio. */
export class ImpresionControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeImpresion) {}

  recibosEnPdf = async (
    solicitud: FastifyRequest<{ Params: ParamsPlanilla; Querystring: ConsultaDeRecibosEnPdf }>,
    respuesta: FastifyReply,
  ) => {
    const archivo = await this.casosDeUso.recibosEnPdf.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
      trabajadorId: solicitud.query.trabajadorId,
    });
    return enviar(respuesta, archivo, { mime: 'application/pdf', modo: 'inline' });
  };

  constanciasEnPdf = async (
    solicitud: FastifyRequest<{ Params: ParamsPlanilla; Querystring: ConsultaDeRecibosEnPdf }>,
    respuesta: FastifyReply,
  ) => {
    const archivo = await this.casosDeUso.constancias.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
      trabajadorId: solicitud.query.trabajadorId,
    });
    return enviar(respuesta, archivo, { mime: 'application/pdf', modo: 'inline' });
  };

  vacacionesDeLaPlanilla = async (solicitud: FastifyRequest<{ Params: ParamsPlanilla }>, respuesta: FastifyReply) => {
    const { planillaId } = solicitud.params;
    const archivo = await this.casosDeUso.vacaciones.dePlanilla(operadorDe(solicitud), planillaId);
    return enviar(respuesta, archivo, { mime: 'application/pdf', modo: 'inline' });
  };

  vacacionesDelGoce = async (solicitud: FastifyRequest<{ Params: ParamsNovedad }>, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.vacaciones.deGoce(operadorDe(solicitud), solicitud.params.novedadId);
    return enviar(respuesta, archivo, { mime: 'application/pdf', modo: 'inline' });
  };

  certificadoEnPdf = async (
    solicitud: FastifyRequest<{ Params: ParamsRelacion; Querystring: ConsultaDeCertificado }>,
    respuesta: FastifyReply,
  ) => {
    const archivo = await this.casosDeUso.certificado.ejecutar(operadorDe(solicitud), {
      relacionId: solicitud.params.relacionId,
      vista: vistaDeMontosDe(solicitud),
      pedido: solicitud.query,
    });
    return enviar(respuesta, archivo, { mime: 'application/pdf', modo: 'inline' });
  };

  reporte = async (solicitud: FastifyRequest<{ Params: ParamsPlanilla }>, respuesta: FastifyReply) => {
    const reporte = await this.casosDeUso.reporte.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.header('Cache-Control', 'private, no-store').send(reporte);
  };

  exportar = async (solicitud: FastifyRequest<{ Params: ParamsPlanilla }>, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.exportar.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });
    return enviar(respuesta, archivo, { mime: TIPO_EXCEL, modo: 'attachment' });
  };
}
