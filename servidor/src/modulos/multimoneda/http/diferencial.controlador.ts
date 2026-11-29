import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { OperacionesPorRevisar } from '../aplicacion/casos-uso/operaciones-por-revisar.js';
import type { ReporteDelDiferencial } from '../aplicacion/casos-uso/reporte-del-diferencial.js';
import type { FiltroDelDiferencialSolicitado, RangoPorRevisarSolicitado } from './diferencial.esquemas-http.js';

export interface CasosDeUsoDelDiferencial {
  reporte: ReporteDelDiferencial;
  porRevisar: OperacionesPorRevisar;
}

/** Traduce las peticiones del reporte del diferencial y de la lista por revisar (solo lectura) a sus casos de uso. */
export class DiferencialControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDelDiferencial) {}

  reporte = (solicitud: FastifyRequest<{ Querystring: FiltroDelDiferencialSolicitado }>) =>
    this.casosDeUso.reporte.ejecutar(operadorDe(solicitud), solicitud.query);

  porRevisar = (solicitud: FastifyRequest<{ Querystring: RangoPorRevisarSolicitado }>) =>
    this.casosDeUso.porRevisar.ejecutar(operadorDe(solicitud), solicitud.query);
}
