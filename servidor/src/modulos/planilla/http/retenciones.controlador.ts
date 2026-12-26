import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularPagoDeRetencion } from '../aplicacion/casos-uso/retenciones/anular-pago-de-retencion.js';
import type { AnotarComprobante } from '../aplicacion/casos-uso/retenciones/anotar-comprobante.js';
import type { VerDestinoDelPago } from '../aplicacion/casos-uso/retenciones/ver-destino-del-pago.js';
import type { ListarPagosDeRetenciones } from '../aplicacion/casos-uso/retenciones/listar-pagos-de-retenciones.js';
import type { ListarRetencionesPorEntregar } from '../aplicacion/casos-uso/retenciones/listar-retenciones-por-entregar.js';
import type { ObtenerPagoDeRetencion } from '../aplicacion/casos-uso/retenciones/obtener-pago-de-retencion.js';
import type { PagarRetencion } from '../aplicacion/casos-uso/retenciones/pagar-retencion.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';
import type {
  AnulacionDeRetencionSolicitada,
  ComprobanteSolicitado,
  ConsultaDeDestino,
  FiltroDePagosSolicitado,
  PagoDeRetencionSolicitado,
  ParamsDePagoDeRetencion,
} from './retenciones.esquemas-http.js';

export interface CasosDeUsoDeRetenciones {
  listar: ListarRetencionesPorEntregar;
  pagar: PagarRetencion;
  pagos: ListarPagosDeRetenciones;
  destino: VerDestinoDelPago;
  obtener: ObtenerPagoDeRetencion;
  comprobante: AnotarComprobante;
  anular: AnularPagoDeRetencion;
}

/** Traduce las peticiones HTTP de las retenciones; no contiene reglas. */
export class RetencionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRetenciones) {}

  listar = (solicitud: FastifyRequest) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), vistaDeDescuentosDe(solicitud));

  pagos = (solicitud: FastifyRequest<{ Querystring: FiltroDePagosSolicitado }>) =>
    this.casosDeUso.pagos.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.query.descuentoId ?? null,
      vista: vistaDeDescuentosDe(solicitud),
    });

  destino = (solicitud: FastifyRequest<{ Querystring: ConsultaDeDestino }>) =>
    this.casosDeUso.destino.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.query.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  pagar = async (solicitud: FastifyRequest<{ Body: PagoDeRetencionSolicitado }>, respuesta: FastifyReply) => {
    const pago = await this.casosDeUso.pagar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(pago);
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDePagoDeRetencion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  comprobante = (solicitud: FastifyRequest<{ Params: ParamsDePagoDeRetencion; Body: ComprobanteSolicitado }>) =>
    this.casosDeUso.comprobante.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      comprobante: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsDePagoDeRetencion; Body: AnulacionDeRetencionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      pagoId: solicitud.params.pagoId,
      ...solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
}
