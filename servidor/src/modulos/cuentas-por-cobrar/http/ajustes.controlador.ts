import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularAjuste } from '../aplicacion/casos-uso/ajustes/anular-ajuste.js';
import type { ListarAjustesDeDocumento } from '../aplicacion/casos-uso/ajustes/listar-ajustes.js';
import type { RegistrarAjuste } from '../aplicacion/casos-uso/ajustes/registrar-ajuste.js';
import type {
  MotivoSolicitado,
  ParamsDeDocumentoAjustado,
  ParamsDeId,
  RegistrarAjusteSolicitado,
} from './saldos.esquemas-http.js';

export interface CasosDeUsoDeAjustes {
  listar: ListarAjustesDeDocumento;
  registrar: RegistrarAjuste;
  anular: AnularAjuste;
}

export class AjustesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAjustes) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsDeDocumentoAjustado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.documentoId);

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarAjusteSolicitado }>, respuesta: FastifyReply) => {
    const ajuste = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(ajuste);
  };

  anular = async (
    solicitud: FastifyRequest<{ Params: ParamsDeId; Body: MotivoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });
    return respuesta.code(204).send();
  };
}
