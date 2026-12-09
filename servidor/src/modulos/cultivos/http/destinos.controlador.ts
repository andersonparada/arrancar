import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarDestino } from '../aplicacion/casos-uso/destinos/actualizar-destino.js';
import type { CrearDestino } from '../aplicacion/casos-uso/destinos/crear-destino.js';
import type { ListarDestinos } from '../aplicacion/casos-uso/destinos/listar-destinos.js';
import type { ObtenerDestino } from '../aplicacion/casos-uso/destinos/obtener-destino.js';
import type { EliminarDestino } from '../aplicacion/casos-uso/destinos/eliminar-destino.js';
import type { DestinoSolicitado, ParamsDestino } from './destinos.esquemas-http.js';

export interface CasosDeUsoDeDestinos {
  listar: ListarDestinos;
  obtener: ObtenerDestino;
  crear: CrearDestino;
  actualizar: ActualizarDestino;
  eliminar: EliminarDestino;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DestinosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDestinos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDestino }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.destinoId);

  crear = async (solicitud: FastifyRequest<{ Body: DestinoSolicitado }>, respuesta: FastifyReply) => {
    const destino = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(destino);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsDestino; Body: DestinoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      destinoId: solicitud.params.destinoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsDestino }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.destinoId);
    return respuesta.status(204).send();
  };
}
