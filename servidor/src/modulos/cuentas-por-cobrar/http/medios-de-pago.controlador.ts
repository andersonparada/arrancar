import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/actualizar-medio-de-pago.js';
import type { EliminarMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/eliminar-medio-de-pago.js';
import type { CrearMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/crear-medio-de-pago.js';
import type { ListarMediosDePago } from '../aplicacion/casos-uso/medios-de-pago/listar-medios-de-pago.js';
import type { ObtenerMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/obtener-medio-de-pago.js';
import type { MedioDePagoSolicitado, ParamsMedioDePago } from './medios-de-pago.esquemas-http.js';

export interface CasosDeUsoDeMediosDePago {
  listar: ListarMediosDePago;
  obtener: ObtenerMedioDePago;
  crear: CrearMedioDePago;
  actualizar: ActualizarMedioDePago;
  eliminar: EliminarMedioDePago;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class MediosDePagoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeMediosDePago) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsMedioDePago }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.medioDePagoId);

  crear = async (solicitud: FastifyRequest<{ Body: MedioDePagoSolicitado }>, respuesta: FastifyReply) => {
    const medioDePago = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(medioDePago);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsMedioDePago; Body: MedioDePagoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      medioDePagoId: solicitud.params.medioDePagoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsMedioDePago }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.medioDePagoId);
    return respuesta.status(204).send();
  };
}
