import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarCambios } from '../aplicacion/casos-uso/cambios/listar-cambios.js';
import type { RegistrarCambio } from '../aplicacion/casos-uso/cambios/registrar-cambio.js';
import type { ActualizarRenglon } from '../aplicacion/casos-uso/renglones/actualizar-renglon.js';
import type { AgregarRenglon } from '../aplicacion/casos-uso/renglones/agregar-renglon.js';
import type { EliminarRenglon } from '../aplicacion/casos-uso/renglones/eliminar-renglon.js';
import type { GuardarRenglonesEnLote } from '../aplicacion/casos-uso/renglones/guardar-renglones-en-lote.js';
import type {
  CambioSolicitado,
  LoteSolicitado,
  ParamsPresupuesto,
  ParamsRenglon,
  RenglonSolicitado,
} from './presupuestos.esquemas-http.js';

export interface CasosDeUsoDeRenglones {
  agregar: AgregarRenglon;
  actualizar: ActualizarRenglon;
  eliminar: EliminarRenglon;
  cambiar: RegistrarCambio;
  cambios: ListarCambios;
  lote: GuardarRenglonesEnLote;
}

/** Los renglones de un presupuesto y sus cambios. */
export class RenglonesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRenglones) {}

  agregar = async (
    solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: RenglonSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const renglon = await this.casosDeUso.agregar.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(renglon);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsRenglon; Body: RenglonSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), { ...solicitud.params, solicitud: solicitud.body });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsRenglon }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };

  lote = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: LoteSolicitado }>) =>
    this.casosDeUso.lote.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      solicitud: solicitud.body,
    });

  cambios = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto }>) =>
    this.casosDeUso.cambios.ejecutar(operadorDe(solicitud), solicitud.params.presupuestoId);

  cambiar = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: CambioSolicitado }>) =>
    this.casosDeUso.cambiar.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      solicitud: solicitud.body,
    });
}
