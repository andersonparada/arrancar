import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularAbono } from '../aplicacion/casos-uso/abonos/anular-abono.js';
import type { ListarAbonos } from '../aplicacion/casos-uso/abonos/listar-abonos.js';
import type { RegistrarAbono } from '../aplicacion/casos-uso/abonos/registrar-abono.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';
import type {
  AbonoSolicitado,
  AnulacionDeAbonoSolicitada,
  ParamsDeAbono,
  ParamsDeAbonos,
} from './abonos.esquemas-http.js';

export interface CasosDeUsoDeAbonos {
  listar: ListarAbonos;
  registrar: RegistrarAbono;
  anular: AnularAbono;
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
}
