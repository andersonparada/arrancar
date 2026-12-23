import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { PagarReintegro } from '../aplicacion/casos-uso/abonos/pagar-reintegro.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularReintegro } from '../aplicacion/casos-uso/abonos/anular-reintegro.js';
import type { RegistrarReintegro } from '../aplicacion/casos-uso/abonos/registrar-reintegro.js';
import type { AnularAbono } from '../aplicacion/casos-uso/abonos/anular-abono.js';
import type { ListarAbonos } from '../aplicacion/casos-uso/abonos/listar-abonos.js';
import type { RegistrarAbono } from '../aplicacion/casos-uso/abonos/registrar-abono.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';
import type {
  AbonoSolicitado,
  AnulacionDeAbonoSolicitada,
  ParamsDeAbono,
  ParamsDeAbonos,
  PagoDeReintegroSolicitado,
  ParamsDeReintegro,
  ReintegroSolicitado,
} from './abonos.esquemas-http.js';

export interface CasosDeUsoDeAbonos {
  listar: ListarAbonos;
  registrar: RegistrarAbono;
  anular: AnularAbono;
  registrarReintegro: RegistrarReintegro;
  anularReintegro: AnularReintegro;
  pagarReintegro: PagarReintegro;
}

/** Traduce las peticiones HTTP de los abonos a casos de uso; no contiene reglas de negocio. */
export class AbonosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAbonos) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsDeAbonos }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeAbonos; Body: AbonoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const abono = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(abono);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeAbono; Body: AnulacionDeAbonoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });

  registrarReintegro = async (
    solicitud: FastifyRequest<{ Params: ParamsDeAbonos; Body: ReintegroSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const reintegro = await this.casosDeUso.registrarReintegro.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
      puedePagar: contextoDe(solicitud).permisos.has('planilla.descuentos.pagar_reintegros'),
    });
    return respuesta.status(201).send(reintegro);
  };

  pagarReintegro = (solicitud: FastifyRequest<{ Params: ParamsDeReintegro; Body: PagoDeReintegroSolicitado }>) =>
    this.casosDeUso.pagarReintegro.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      pago: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  anularReintegro = (solicitud: FastifyRequest<{ Params: ParamsDeReintegro; Body: AnulacionDeAbonoSolicitada }>) =>
    this.casosDeUso.anularReintegro.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });
}
