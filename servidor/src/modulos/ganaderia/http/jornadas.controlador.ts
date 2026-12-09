import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CerrarJornada } from '../aplicacion/casos-uso/jornadas/cerrar-jornada.js';
import type { CrearJornada } from '../aplicacion/casos-uso/jornadas/crear-jornada.js';
import type { EliminarJornada } from '../aplicacion/casos-uso/jornadas/eliminar-jornada.js';
import type { ListarJornadas } from '../aplicacion/casos-uso/jornadas/listar-jornadas.js';
import type { ObtenerJornada } from '../aplicacion/casos-uso/jornadas/obtener-jornada.js';
import type { FiltroDeJornadasSolicitado, JornadaSolicitada, ParamsJornada } from './jornadas.esquemas-http.js';

export interface CasosDeUsoDeJornadas {
  listar: ListarJornadas;
  obtener: ObtenerJornada;
  crear: CrearJornada;
  cerrar: CerrarJornada;
  eliminar: EliminarJornada;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class JornadasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeJornadas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeJornadasSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsJornada }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId);

  crear = async (solicitud: FastifyRequest<{ Body: JornadaSolicitada }>, respuesta: FastifyReply) => {
    const jornada = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(jornada);
  };

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsJornada }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId);

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsJornada }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.jornadaId);
    return respuesta.status(204).send();
  };
}
