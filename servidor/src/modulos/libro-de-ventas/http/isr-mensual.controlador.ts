import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarIsrMensual } from '../aplicacion/casos-uso/isr-mensual/consultar-isr-mensual.js';
import type {
  AnularPagoDeIsrMensual,
  MarcarIsrMensualPagado,
} from '../aplicacion/casos-uso/isr-mensual/pagos-de-isr-mensual.js';
import type {
  AnulacionDelPagoDelIsrSolicitada,
  MarcaDePagadoDelIsrSolicitada,
  ParamsDelPeriodo,
} from './libro.esquemas-http.js';

export interface CasosDeUsoDelIsrMensual {
  consultar: ConsultarIsrMensual;
  marcarPagado: MarcarIsrMensualPagado;
  anularPago: AnularPagoDeIsrMensual;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class IsrMensualControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDelIsrMensual) {}

  consultar = (solicitud: FastifyRequest<{ Params: ParamsDelPeriodo }>) =>
    this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), solicitud.params.periodo);

  marcarPagado = async (
    solicitud: FastifyRequest<{ Params: ParamsDelPeriodo; Body: MarcaDePagadoDelIsrSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const { periodo } = solicitud.params;
    const pago = await this.casosDeUso.marcarPagado.ejecutar(operadorDe(solicitud), { periodo, ...solicitud.body });
    return respuesta
      .status(201)
      .send({ id: pago.id, pagadoEn: pago.pagadoEn, numeroDeFormulario: pago.numeroDeFormulario });
  };

  anularPago = async (
    solicitud: FastifyRequest<{ Params: ParamsDelPeriodo; Body: AnulacionDelPagoDelIsrSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const { periodo } = solicitud.params;
    await this.casosDeUso.anularPago.ejecutar(operadorDe(solicitud), { periodo, motivo: solicitud.body.motivo });
    return respuesta.status(204).send();
  };
}
