import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import type { ObtenerVenta } from '../aplicacion/casos-uso/ventas/obtener-venta.js';
import type { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import type { AnularVentaSolicitada, ParamsVenta, RegistrarVentaSolicitada } from './ventas.esquemas-http.js';

export interface CasosDeUsoDeVentas {
  registrar: RegistrarVenta;
  anular: AnularVenta;
  obtener: ObtenerVenta;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class VentasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeVentas) {}

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarVentaSolicitada }>, respuesta: FastifyReply) => {
    const venta = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(venta);
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  anular = (solicitud: FastifyRequest<{ Params: ParamsVenta; Body: AnularVentaSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      ventaId: solicitud.params.ventaId,
      motivo: solicitud.body.motivo,
      autorizacionId: solicitud.body.autorizacionId,
    });
}
