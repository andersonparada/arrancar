import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  BuscarClientesParaCobrarEnCaja,
  ListarPagosDelTurno,
  ObtenerOpcionesDePagoEnCaja,
  ObtenerRecibosDelPago,
} from '../aplicacion/casos-uso/pagos-en-caja/consultar-pagos-en-caja.js';
import type { ObtenerDeudaDelCliente } from '../aplicacion/casos-uso/pagos-en-caja/obtener-deuda-del-cliente.js';
import type { ObtenerCreditoDelCliente } from '../aplicacion/casos-uso/pagos-en-caja/obtener-credito-del-cliente.js';
import type { ObtenerDatosParaAnularRecibo } from '../aplicacion/casos-uso/recibos/obtener-datos-para-anular-recibo.js';
import type { AnularRecibo } from '../aplicacion/casos-uso/recibos/anular-recibo.js';
import type { RegistrarPagoEnCaja } from '../aplicacion/casos-uso/pagos-en-caja/registrar-pago-en-caja.js';
import type {
  AnularReciboSolicitado,
  BuscarClientesSolicitado,
  ClienteDelPago,
  CobroDelPago,
  PagosDelTurnoSolicitados,
  RegistrarPagoSolicitado,
} from './pagos-en-caja.esquemas-http.js';

export interface CasosDeUsoDePagosEnCaja {
  registrar: RegistrarPagoEnCaja;
  opciones: ObtenerOpcionesDePagoEnCaja;
  clientes: BuscarClientesParaCobrarEnCaja;
  deuda: ObtenerDeudaDelCliente;
  delTurno: ListarPagosDelTurno;
  recibos: ObtenerRecibosDelPago;
  anular: AnularRecibo;
  paraAnular: ObtenerDatosParaAnularRecibo;
  credito: ObtenerCreditoDelCliente;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PagosEnCajaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePagosEnCaja) {}

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarPagoSolicitado }>, respuesta: FastifyReply) => {
    const pago = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(pago);
  };

  anular = async (
    solicitud: FastifyRequest<{ Params: CobroDelPago; Body: AnularReciboSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      cobroId: solicitud.params.cobroId,
      ...solicitud.body,
    });
    return respuesta.code(204).send();
  };

  paraAnular = (solicitud: FastifyRequest<{ Params: CobroDelPago }>) =>
    this.casosDeUso.paraAnular.ejecutar(operadorDe(solicitud), solicitud.params.cobroId);

  credito = (solicitud: FastifyRequest<{ Params: ClienteDelPago }>) =>
    this.casosDeUso.credito.ejecutar(operadorDe(solicitud), solicitud.params.clienteId);

  opciones = (solicitud: FastifyRequest) => this.casosDeUso.opciones.ejecutar(operadorDe(solicitud));

  clientes = (solicitud: FastifyRequest<{ Querystring: BuscarClientesSolicitado }>) =>
    this.casosDeUso.clientes.ejecutar(operadorDe(solicitud), solicitud.query.buscar);

  deuda = (solicitud: FastifyRequest<{ Params: ClienteDelPago }>) =>
    this.casosDeUso.deuda.ejecutar(operadorDe(solicitud), solicitud.params.clienteId);

  delTurno = (solicitud: FastifyRequest<{ Querystring: PagosDelTurnoSolicitados }>) =>
    this.casosDeUso.delTurno.ejecutar(operadorDe(solicitud), solicitud.query.turnoId);

  recibos = (solicitud: FastifyRequest<{ Params: CobroDelPago }>) =>
    this.casosDeUso.recibos.ejecutar(operadorDe(solicitud), solicitud.params.cobroId);
}
