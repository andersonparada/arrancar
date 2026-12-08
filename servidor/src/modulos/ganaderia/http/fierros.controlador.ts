import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarFierro } from '../aplicacion/casos-uso/fierros/actualizar-fierro.js';
import type { CrearFierro } from '../aplicacion/casos-uso/fierros/crear-fierro.js';
import type { EliminarFierro } from '../aplicacion/casos-uso/fierros/eliminar-fierro.js';
import type { ListarFierros } from '../aplicacion/casos-uso/fierros/listar-fierros.js';
import type { ObtenerFierro } from '../aplicacion/casos-uso/fierros/obtener-fierro.js';
import type { FierroSolicitado, ParamsFierro } from './fierros.esquemas-http.js';

export interface CasosDeUsoDeFierros {
  listar: ListarFierros;
  obtener: ObtenerFierro;
  crear: CrearFierro;
  eliminar: EliminarFierro;
  actualizar: ActualizarFierro;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class FierrosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeFierros) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsFierro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.fierroId);

  crear = async (solicitud: FastifyRequest<{ Body: FierroSolicitado }>, respuesta: FastifyReply) => {
    const fierro = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(fierro);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsFierro; Body: FierroSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      fierroId: solicitud.params.fierroId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsFierro }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.fierroId);
    return respuesta.status(204).send();
  };
}
