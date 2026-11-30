import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarCaja } from '../aplicacion/casos-uso/cajas/actualizar-caja.js';
import type { CrearCaja } from '../aplicacion/casos-uso/cajas/crear-caja.js';
import type { EliminarCaja } from '../aplicacion/casos-uso/cajas/eliminar-caja.js';
import type { ListarCajas } from '../aplicacion/casos-uso/cajas/listar-cajas.js';
import type { ObtenerCaja } from '../aplicacion/casos-uso/cajas/obtener-caja.js';
import type { CajaSolicitada, ParamsCaja } from './cajas.esquemas-http.js';

export interface CasosDeUsoDeCajas {
  listar: ListarCajas;
  obtener: ObtenerCaja;
  crear: CrearCaja;
  actualizar: ActualizarCaja;
  eliminar: EliminarCaja;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CajasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCajas) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCaja }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.cajaId);

  crear = async (solicitud: FastifyRequest<{ Body: CajaSolicitada }>, respuesta: FastifyReply) => {
    const caja = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(caja);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsCaja; Body: CajaSolicitada }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      cajaId: solicitud.params.cajaId,
      solicitud: solicitud.body,
    });
  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsCaja }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.cajaId);
    return respuesta.status(204).send();
  };
}
