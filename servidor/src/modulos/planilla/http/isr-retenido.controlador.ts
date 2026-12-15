import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularPagoDeIsr } from '../aplicacion/casos-uso/declaraciones/anular-pago-de-isr.js';
import type { ConsultarIsrDelMes, ListarPagosDeIsr } from '../aplicacion/casos-uso/declaraciones/consultas-de-isr.js';
import type { PagarIsrRetenido } from '../aplicacion/casos-uso/declaraciones/isr-retenido.js';
import type {
  AnulacionDeDeclaracionSolicitada,
  ConsultaDelIsr,
  PagoDeIsrSolicitado,
  ParamsPagoDeIsr,
} from './declaraciones.esquemas-http.js';
import { vistaDeMontosDe } from './planillas.controlador.js';

export interface CasosDeUsoDelIsr {
  listar: ListarPagosDeIsr;
  delMes: ConsultarIsrDelMes;
  pagar: PagarIsrRetenido;
  anular: AnularPagoDeIsr;
}

/** El pago del ISR retenido a la SAT; traduce HTTP a casos de uso sin reglas de negocio. */
export class IsrRetenidoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDelIsr) {}

  listar = (solicitud: FastifyRequest) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { vista: vistaDeMontosDe(solicitud) });

  delMes = (solicitud: FastifyRequest<{ Querystring: ConsultaDelIsr }>) =>
    this.casosDeUso.delMes.ejecutar(operadorDe(solicitud), {
      mes: solicitud.query.mes,
      vista: vistaDeMontosDe(solicitud),
    });

  pagar = async (solicitud: FastifyRequest<{ Body: PagoDeIsrSolicitado }>, respuesta: FastifyReply) => {
    const pago = await this.casosDeUso.pagar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(pago);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsPagoDeIsr; Body: AnulacionDeDeclaracionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
}
