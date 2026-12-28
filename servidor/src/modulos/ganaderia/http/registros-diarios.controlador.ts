import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularRegistroDiario } from '../aplicacion/casos-uso/registros-diarios/anular-registro-diario.js';
import type { ConsultarPostura } from '../aplicacion/casos-uso/registros-diarios/consultar-postura.js';
import type {
  ListarRegistrosDiarios,
  ResumirRegistrosDelDia,
} from '../aplicacion/casos-uso/registros-diarios/consultar-registros-diarios.js';
import type { RegistrarRegistroDiario } from '../aplicacion/casos-uso/registros-diarios/registrar-registro-diario.js';
import type { SolicitudDeAnulacion } from '../aplicacion/dto/compra.dto.js';
import type { ParamsLote } from './lotes.esquemas-http.js';
import type {
  FiltroDePosturaSolicitado,
  ParamsRegistroDiario,
  RegistroDiarioSolicitado,
  ResumenDelDiaSolicitado,
} from './registros-diarios.esquemas-http.js';

export interface CasosDeUsoDeRegistrosDiarios {
  listar: ListarRegistrosDiarios;
  resumir: ResumirRegistrosDelDia;
  registrar: RegistrarRegistroDiario;
  anular: AnularRegistroDiario;
  postura: ConsultarPostura;
}

/** Traduce las peticiones HTTP del registro del día a casos de uso. */
export class RegistrosDiariosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRegistrosDiarios) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsLote }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.loteId);

  resumir = (solicitud: FastifyRequest<{ Querystring: ResumenDelDiaSolicitado }>) =>
    this.casosDeUso.resumir.ejecutar(operadorDe(solicitud), solicitud.query.fecha);

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsLote; Body: RegistroDiarioSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { params, body } = solicitud;
    const anotado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      loteId: params.loteId,
      solicitud: body,
    });
    return respuesta.status(201).send(anotado);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsRegistroDiario; Body: SolicitudDeAnulacion }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      registroId: solicitud.params.registroId,
      solicitud: solicitud.body,
    });

  postura = (solicitud: FastifyRequest<{ Params: ParamsLote; Querystring: FiltroDePosturaSolicitado }>) =>
    this.casosDeUso.postura.ejecutar(operadorDe(solicitud), {
      loteId: solicitud.params.loteId,
      filtro: solicitud.query,
    });
}
