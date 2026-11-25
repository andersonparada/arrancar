import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ReporteDeCalendarioDeRentas } from '../aplicacion/casos-uso/reportes/reporte-de-calendario-de-rentas.js';
import type { ReporteDeContratos } from '../aplicacion/casos-uso/reportes/reporte-de-contratos.js';
import type { ReporteDeHistorialDeUsos } from '../aplicacion/casos-uso/reportes/reporte-de-historial-de-usos.js';
import type { ReporteDeInmueblesYValores } from '../aplicacion/casos-uso/reportes/reporte-de-inmuebles-y-valores.js';
import type { ReporteDeParcelasIncompletas } from '../aplicacion/casos-uso/reportes/reporte-de-parcelas-incompletas.js';
import type { ReporteDeSuperficie } from '../aplicacion/casos-uso/reportes/reporte-de-superficie.js';
import type {
  FiltroDeCalendarioDeRentasSolicitado,
  FiltroDeContratosDeReporteSolicitado,
  FiltroDeHistorialDeUsosSolicitado,
  FiltroDeInmueblesYValoresSolicitado,
  FiltroDeParcelasIncompletasSolicitado,
  FiltroDeSuperficieSolicitado,
} from './reportes.esquemas-http.js';

export interface CasosDeUsoDeReportes {
  superficie: ReporteDeSuperficie;
  historialDeUsos: ReporteDeHistorialDeUsos;
  contratos: ReporteDeContratos;
  calendarioDeRentas: ReporteDeCalendarioDeRentas;
  inmueblesYValores: ReporteDeInmueblesYValores;
  parcelasIncompletas: ReporteDeParcelasIncompletas;
}

/** Traduce las peticiones de los reportes de Parcelas (solo lectura) a sus casos de uso. */
export class ReportesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeReportes) {}

  superficie = (solicitud: FastifyRequest<{ Querystring: FiltroDeSuperficieSolicitado }>) =>
    this.casosDeUso.superficie.ejecutar(operadorDe(solicitud), solicitud.query);

  historialDeUsos = (solicitud: FastifyRequest<{ Querystring: FiltroDeHistorialDeUsosSolicitado }>) =>
    this.casosDeUso.historialDeUsos.ejecutar(operadorDe(solicitud), solicitud.query);

  contratos = (solicitud: FastifyRequest<{ Querystring: FiltroDeContratosDeReporteSolicitado }>) =>
    this.casosDeUso.contratos.ejecutar(operadorDe(solicitud), solicitud.query);

  calendarioDeRentas = (solicitud: FastifyRequest<{ Querystring: FiltroDeCalendarioDeRentasSolicitado }>) =>
    this.casosDeUso.calendarioDeRentas.ejecutar(operadorDe(solicitud), solicitud.query);

  inmueblesYValores = (solicitud: FastifyRequest<{ Querystring: FiltroDeInmueblesYValoresSolicitado }>) =>
    this.casosDeUso.inmueblesYValores.ejecutar(operadorDe(solicitud), solicitud.query);

  parcelasIncompletas = (solicitud: FastifyRequest<{ Querystring: FiltroDeParcelasIncompletasSolicitado }>) =>
    this.casosDeUso.parcelasIncompletas.ejecutar(operadorDe(solicitud), solicitud.query);
}
