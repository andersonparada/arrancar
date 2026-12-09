import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirTurno } from '../aplicacion/casos-uso/turnos/abrir-turno.js';
import type { ListarTurnos } from '../aplicacion/casos-uso/turnos/listar-turnos.js';
import type { ObtenerTurno } from '../aplicacion/casos-uso/turnos/obtener-turno.js';
import type { AbrirTurnoSolicitado, FiltroDeTurnosSolicitado, ParamsTurno } from './turnos.esquemas-http.js';

export interface CasosDeUsoDeTurnos {
  listar: ListarTurnos;
  obtener: ObtenerTurno;
  abrir: AbrirTurno;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class TurnosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeTurnos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeTurnosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      cajaId: solicitud.query.cajaId ?? null,
      estado: solicitud.query.estado ?? null,
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsTurno }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.turnoId);

  abrir = async (solicitud: FastifyRequest<{ Body: AbrirTurnoSolicitado }>, respuesta: FastifyReply) => {
    const turno = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(turno);
  };
}
