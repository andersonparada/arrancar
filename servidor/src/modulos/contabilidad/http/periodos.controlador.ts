import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CerrarPeriodo } from '../aplicacion/casos-uso/cierre/cerrar-periodo.js';
import type { ListarPeriodos } from '../aplicacion/casos-uso/cierre/listar-periodos.js';
import type { ReabrirPeriodo } from '../aplicacion/casos-uso/cierre/reabrir-periodo.js';
import type { RegenerarPeriodo } from '../aplicacion/casos-uso/cierre/regenerar-periodo.js';
import type { RevisarCierre } from '../aplicacion/casos-uso/cierre/revisar-cierre.js';
import type {
  CierreDePeriodoSolicitado,
  ParamsDePeriodo,
  ReaperturaDePeriodoSolicitada,
} from './periodos.esquemas-http.js';

export interface CasosDeUsoDePeriodos {
  listar: ListarPeriodos;
  revisar: RevisarCierre;
  cerrar: CerrarPeriodo;
  reabrir: ReabrirPeriodo;
  regenerar: RegenerarPeriodo;
}

/** Traduce las peticiones HTTP del cierre mensual a casos de uso; no contiene reglas de negocio. */
export class PeriodosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePeriodos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  revisar = (solicitud: FastifyRequest<{ Params: ParamsDePeriodo }>) =>
    this.casosDeUso.revisar.ejecutar(operadorDe(solicitud), solicitud.params);

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsDePeriodo; Body: CierreDePeriodoSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.params, solicitud.body);

  reabrir = (solicitud: FastifyRequest<{ Params: ParamsDePeriodo; Body: ReaperturaDePeriodoSolicitada }>) =>
    this.casosDeUso.reabrir.ejecutar(operadorDe(solicitud), solicitud.params, solicitud.body);

  regenerar = (solicitud: FastifyRequest<{ Params: ParamsDePeriodo }>) =>
    this.casosDeUso.regenerar.ejecutar(operadorDe(solicitud), solicitud.params);
}
