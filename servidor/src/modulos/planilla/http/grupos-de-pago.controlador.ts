import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/actualizar-grupo-de-pago.js';
import type { CrearGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/crear-grupo-de-pago.js';
import type { EliminarGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/eliminar-grupo-de-pago.js';
import type { ListarGruposDePago } from '../aplicacion/casos-uso/grupos-de-pago/listar-grupos-de-pago.js';
import type { ObtenerGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/obtener-grupo-de-pago.js';
import type { GrupoDePagoSolicitado, ParamsGrupoDePago } from './grupos-de-pago.esquemas-http.js';

export interface CasosDeUsoDeGruposDePago {
  listar: ListarGruposDePago;
  obtener: ObtenerGrupoDePago;
  crear: CrearGrupoDePago;
  actualizar: ActualizarGrupoDePago;
  eliminar: EliminarGrupoDePago;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class GruposDePagoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeGruposDePago) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsGrupoDePago }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.grupoDePagoId);

  crear = async (solicitud: FastifyRequest<{ Body: GrupoDePagoSolicitado }>, respuesta: FastifyReply) => {
    const grupoDePago = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(grupoDePago);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsGrupoDePago; Body: GrupoDePagoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      grupoDePagoId: solicitud.params.grupoDePagoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsGrupoDePago }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.grupoDePagoId);
    return respuesta.status(204).send();
  };
}
