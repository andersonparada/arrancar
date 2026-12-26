import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularHorarioCorto } from '../aplicacion/casos-uso/horarios-cortos/anular-horario-corto.js';
import type { ConsultarHorariosCortos } from '../aplicacion/casos-uso/horarios-cortos/consultar-horarios-cortos.js';
import type { DefinirHorarioCorto } from '../aplicacion/casos-uso/horarios-cortos/definir-horario-corto.js';
import type * as esquemas from './horarios-cortos.esquemas-http.js';

export interface CasosDeUsoDeHorarios {
  consultar: ConsultarHorariosCortos;
  definir: DefinirHorarioCorto;
  anular: AnularHorarioCorto;
}

export class HorariosCortosControlador {
  constructor(private readonly casos: CasosDeUsoDeHorarios) {}

  consultar = (solicitud: FastifyRequest<{ Querystring: esquemas.ConsultaDeHorarios }>) =>
    this.casos.consultar.ejecutar(operadorDe(solicitud), solicitud.query.cuadrillaId ?? null);

  definir = async (solicitud: FastifyRequest<{ Body: esquemas.HorarioSolicitado }>, respuesta: FastifyReply) =>
    respuesta.status(201).send(await this.casos.definir.ejecutar(operadorDe(solicitud), solicitud.body));

  anular = async (
    solicitud: FastifyRequest<{ Params: { id: string }; Body: esquemas.AnulacionDeHorario }>,
    respuesta: FastifyReply,
  ) => {
    const datos = { id: solicitud.params.id, motivo: solicitud.body.motivo };
    await this.casos.anular.ejecutar(operadorDe(solicitud), datos);
    return respuesta.status(204).send();
  };
}
