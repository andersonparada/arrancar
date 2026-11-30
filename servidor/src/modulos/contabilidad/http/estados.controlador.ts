import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { VerBalanceGeneral } from '../aplicacion/casos-uso/estados/ver-balance-general.js';
import type { VerCambiosEnElPatrimonio } from '../aplicacion/casos-uso/estados/ver-cambios-en-el-patrimonio.js';
import type { VerEstadoDeResultados } from '../aplicacion/casos-uso/estados/ver-estado-de-resultados.js';
import type { VerFlujoDeEfectivo } from '../aplicacion/casos-uso/estados/ver-flujo-de-efectivo.js';
import type { VerLibroDeInventarios } from '../aplicacion/casos-uso/estados/ver-libro-de-inventarios.js';
import type {
  FiltroDeUnEjercicioSolicitado,
  FiltroDeUnRangoSolicitado,
  FiltroDelBalanceGeneralSolicitado,
} from './estados.esquemas-http.js';

export interface CasosDeUsoDeEstados {
  balance: VerBalanceGeneral;
  resultados: VerEstadoDeResultados;
  flujo: VerFlujoDeEfectivo;
  patrimonio: VerCambiosEnElPatrimonio;
  inventarios: VerLibroDeInventarios;
}

/** Traduce las peticiones HTTP de los estados financieros a casos de uso; no contiene reglas de negocio. */
export class EstadosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeEstados) {}

  balance = (solicitud: FastifyRequest<{ Querystring: FiltroDelBalanceGeneralSolicitado }>) =>
    this.casosDeUso.balance.ejecutar(operadorDe(solicitud), solicitud.query);

  resultados = (solicitud: FastifyRequest<{ Querystring: FiltroDeUnRangoSolicitado }>) =>
    this.casosDeUso.resultados.ejecutar(operadorDe(solicitud), solicitud.query);

  flujo = (solicitud: FastifyRequest<{ Querystring: FiltroDeUnRangoSolicitado }>) =>
    this.casosDeUso.flujo.ejecutar(operadorDe(solicitud), solicitud.query);

  patrimonio = (solicitud: FastifyRequest<{ Querystring: FiltroDeUnEjercicioSolicitado }>) =>
    this.casosDeUso.patrimonio.ejecutar(operadorDe(solicitud), solicitud.query);

  inventarios = (solicitud: FastifyRequest<{ Querystring: FiltroDeUnEjercicioSolicitado }>) =>
    this.casosDeUso.inventarios.ejecutar(operadorDe(solicitud), solicitud.query);
}
