import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  ListarChequesAnulados,
  ListarPagosSustitutos,
} from '../aplicacion/casos-uso/cheques-anulados/consultas-de-la-bandeja.js';
import type { DescartarDeudaDeChequeAnulado } from '../aplicacion/casos-uso/cheques-anulados/descartar-deuda-de-cheque-anulado.js';
import type { DeshacerDecisionDeChequeAnulado } from '../aplicacion/casos-uso/cheques-anulados/deshacer-decision-de-cheque-anulado.js';
import type { ReconocerDeudaDeChequeAnulado } from '../aplicacion/casos-uso/cheques-anulados/reconocer-deuda-de-cheque-anulado.js';
import type {
  DescartarDeudaSolicitado,
  DeshacerDecisionSolicitado,
  FiltroDeLaBandejaSolicitado,
  ParamsDeChequeAnulado,
  ReconocerDeudaSolicitado,
} from './cheques-anulados.esquemas-http.js';

export interface CasosDeUsoDeChequesAnulados {
  listar: ListarChequesAnulados;
  pagosSustitutos: ListarPagosSustitutos;
  reconocer: ReconocerDeudaDeChequeAnulado;
  descartar: DescartarDeudaDeChequeAnulado;
  deshacer: DeshacerDecisionDeChequeAnulado;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ChequesAnuladosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeChequesAnulados) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeLaBandejaSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query.estado);

  pagosSustitutos = (solicitud: FastifyRequest<{ Params: ParamsDeChequeAnulado }>) =>
    this.casosDeUso.pagosSustitutos.ejecutar(operadorDe(solicitud), solicitud.params.movimientoId);

  reconocer = async (
    solicitud: FastifyRequest<{ Params: ParamsDeChequeAnulado; Body: ReconocerDeudaSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { movimientoId } = solicitud.params;
    const decision = await this.casosDeUso.reconocer.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      movimientoId,
    });
    return respuesta.status(201).send(decision);
  };

  descartar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeChequeAnulado; Body: DescartarDeudaSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { movimientoId } = solicitud.params;
    const decision = await this.casosDeUso.descartar.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      movimientoId,
    });
    return respuesta.status(201).send(decision);
  };

  deshacer = async (
    solicitud: FastifyRequest<{ Params: ParamsDeChequeAnulado; Body: DeshacerDecisionSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { movimientoId } = solicitud.params;
    await this.casosDeUso.deshacer.ejecutar(operadorDe(solicitud), { ...solicitud.body, movimientoId });
    return respuesta.status(204).send();
  };
}
