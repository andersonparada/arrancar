import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarEstablecimiento } from '../aplicacion/casos-uso/establecimientos/actualizar-establecimiento.js';
import type { CrearEstablecimiento } from '../aplicacion/casos-uso/establecimientos/crear-establecimiento.js';
import type { EliminarEstablecimiento } from '../aplicacion/casos-uso/establecimientos/eliminar-establecimiento.js';
import type { ListarEstablecimientos } from '../aplicacion/casos-uso/establecimientos/listar-establecimientos.js';
import type { ObtenerEstablecimiento } from '../aplicacion/casos-uso/establecimientos/obtener-establecimiento.js';
import type { EstablecimientoSolicitado, ParamsEstablecimiento } from './establecimientos.esquemas-http.js';

export interface CasosDeUsoDeEstablecimientos {
  listar: ListarEstablecimientos;
  obtener: ObtenerEstablecimiento;
  crear: CrearEstablecimiento;
  actualizar: ActualizarEstablecimiento;
  eliminar: EliminarEstablecimiento;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class EstablecimientosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeEstablecimientos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsEstablecimiento }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.establecimientoId);

  crear = async (solicitud: FastifyRequest<{ Body: EstablecimientoSolicitado }>, respuesta: FastifyReply) => {
    const establecimiento = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(establecimiento);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsEstablecimiento; Body: EstablecimientoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      establecimientoId: solicitud.params.establecimientoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsEstablecimiento }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.establecimientoId);
    return respuesta.status(204).send();
  };
}
