import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../compartido/http/operador-de-la-solicitud.js';
import type { EntenderAviso } from '../aplicacion/casos-uso/entender-aviso.js';
import type { ListarAvisosDeLaCuenta } from '../aplicacion/casos-uso/listar-avisos-de-la-cuenta.js';

export class AvisosControlador {
  constructor(private readonly casosDeUso: { listar: ListarAvisosDeLaCuenta; entender: EntenderAviso }) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  entender = async (solicitud: FastifyRequest<{ Params: { id: string } }>, respuesta: FastifyReply) => {
    await this.casosDeUso.entender.ejecutar(operadorDe(solicitud), solicitud.params.id);
    return respuesta.status(204).send();
  };
}
