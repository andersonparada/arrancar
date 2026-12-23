import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDepositoDeEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/anular-deposito-de-efectivo.js';
import type { DepositarEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/depositar-efectivo.js';
import type {
  ListarDepositosDeEfectivo,
  ObtenerDepositoDeEfectivo,
  ReporteDeEfectivoSinDepositar,
} from '../aplicacion/casos-uso/depositos-de-efectivo/leer-depositos.js';
import type {
  AnularDepositoSolicitado,
  DepositarEfectivoSolicitado,
  ListarDepositosSolicitado,
  ParamsDeDeposito,
} from './depositos-de-efectivo.esquemas-http.js';

export interface CasosDeUsoDeDepositos {
  depositar: DepositarEfectivo;
  anular: AnularDepositoDeEfectivo;
  listar: ListarDepositosDeEfectivo;
  obtener: ObtenerDepositoDeEfectivo;
  pendientes: ReporteDeEfectivoSinDepositar;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DepositosDeEfectivoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDepositos) {}

  depositar = async (solicitud: FastifyRequest<{ Body: DepositarEfectivoSolicitado }>, respuesta: FastifyReply) => {
    const deposito = await this.casosDeUso.depositar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(deposito);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeDeposito; Body: AnularDepositoSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), { id: solicitud.params.id, motivo: solicitud.body.motivo });

  listar = (solicitud: FastifyRequest<{ Querystring: ListarDepositosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeDeposito }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  pendientes = (solicitud: FastifyRequest) => this.verPendientes(operadorDe(solicitud));

  verPendientes = (operador: Operador) => this.casosDeUso.pendientes.ejecutar(operador);
}
