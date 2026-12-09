import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarJornalero } from '../aplicacion/casos-uso/jornaleros/actualizar-jornalero.js';
import type { CrearJornalero } from '../aplicacion/casos-uso/jornaleros/crear-jornalero.js';
import type { ListarJornaleros } from '../aplicacion/casos-uso/jornaleros/listar-jornaleros.js';
import type { ObtenerJornalero } from '../aplicacion/casos-uso/jornaleros/obtener-jornalero.js';
import type { EliminarJornalero } from '../aplicacion/casos-uso/jornaleros/eliminar-jornalero.js';
import type { JornaleroSolicitado, ParamsJornalero } from './jornaleros.esquemas-http.js';

export interface CasosDeUsoDeJornaleros {
  listar: ListarJornaleros;
  obtener: ObtenerJornalero;
  crear: CrearJornalero;
  actualizar: ActualizarJornalero;
  eliminar: EliminarJornalero;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class JornalerosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeJornaleros) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsJornalero }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.jornaleroId);

  crear = async (solicitud: FastifyRequest<{ Body: JornaleroSolicitado }>, respuesta: FastifyReply) => {
    const jornalero = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(jornalero);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsJornalero; Body: JornaleroSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      jornaleroId: solicitud.params.jornaleroId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsJornalero }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.jornaleroId);
    return respuesta.status(204).send();
  };
}
