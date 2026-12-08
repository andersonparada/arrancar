import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AplicarAbono } from '../aplicacion/casos-uso/aplicaciones/aplicar-abono.js';
import type {
  ListarAplicacionesDeDocumento,
  ObtenerSaldosDelCliente,
} from '../aplicacion/casos-uso/aplicaciones/leer-aplicaciones-y-saldos.js';
import type { QuitarAplicacionDeAbono } from '../aplicacion/casos-uso/aplicaciones/quitar-aplicacion-de-abono.js';
import type {
  AplicarAbonoSolicitado,
  CorteDeSaldosSolicitado,
  ParamsDeAbono,
  ParamsDeAplicacion,
  ParamsDeCliente,
  ParamsDeDocumentoDeAplicaciones,
  QuitarAplicacionSolicitado,
} from './aplicaciones.esquemas-http.js';

export interface CasosDeUsoDeAplicaciones {
  aplicar: AplicarAbono;
  quitar: QuitarAplicacionDeAbono;
  listar: ListarAplicacionesDeDocumento;
  saldos: ObtenerSaldosDelCliente;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AplicacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAplicaciones) {}

  aplicar = (solicitud: FastifyRequest<{ Params: ParamsDeAbono; Body: AplicarAbonoSolicitado }>) =>
    this.casosDeUso.aplicar.ejecutar(operadorDe(solicitud), {
      abonoId: solicitud.params.abonoId,
      ...solicitud.body,
    });

  quitar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeAplicacion; Body: QuitarAplicacionSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.quitar.ejecutar(operadorDe(solicitud), {
      aplicacionId: solicitud.params.aplicacionId,
      motivo: solicitud.body.motivo,
    });
    return respuesta.code(204).send();
  };

  listar = (solicitud: FastifyRequest<{ Params: ParamsDeDocumentoDeAplicaciones }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.documentoId);

  saldos = (solicitud: FastifyRequest<{ Params: ParamsDeCliente; Querystring: CorteDeSaldosSolicitado }>) =>
    this.casosDeUso.saldos.ejecutar(operadorDe(solicitud), {
      clienteId: solicitud.params.clienteId,
      corte: solicitud.query.corte,
    });
}
