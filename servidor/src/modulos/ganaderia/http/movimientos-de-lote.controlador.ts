import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularMovimientoDeLote } from '../aplicacion/casos-uso/movimientos-de-lote/anular-movimiento.js';
import type { ListarMovimientosDeLote } from '../aplicacion/casos-uso/movimientos-de-lote/listar-movimientos.js';
import type { PasarCabezas } from '../aplicacion/casos-uso/movimientos-de-lote/pasar-cabezas.js';
import type { RegistrarEntradaDeCabezas } from '../aplicacion/casos-uso/movimientos-de-lote/registrar-entrada.js';
import type { RegistrarMuertes } from '../aplicacion/casos-uso/movimientos-de-lote/registrar-muertes.js';
import type { SolicitudDeAnulacion } from '../aplicacion/dto/compra.dto.js';
import type { ParamsLote } from './lotes.esquemas-http.js';
import type {
  EntradaSolicitada,
  MuertesSolicitadas,
  ParamsMovimiento,
  PasoSolicitado,
} from './movimientos-de-lote.esquemas-http.js';

export interface CasosDeUsoDeMovimientos {
  listar: ListarMovimientosDeLote;
  entrada: RegistrarEntradaDeCabezas;
  muertes: RegistrarMuertes;
  paso: PasarCabezas;
  anular: AnularMovimientoDeLote;
}

/** Traduce las peticiones HTTP del libro de cabezas a casos de uso. */
export class MovimientosDeLoteControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeMovimientos) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsLote }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.loteId);

  entrada = async (
    solicitud: FastifyRequest<{ Params: ParamsLote; Body: EntradaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const { params, body } = solicitud;
    const libro = await this.casosDeUso.entrada.ejecutar(operadorDe(solicitud), {
      loteId: params.loteId,
      solicitud: body,
    });
    return respuesta.status(201).send(libro);
  };

  muertes = async (
    solicitud: FastifyRequest<{ Params: ParamsLote; Body: MuertesSolicitadas }>,
    respuesta: FastifyReply,
  ) => {
    const { params, body } = solicitud;
    const libro = await this.casosDeUso.muertes.ejecutar(operadorDe(solicitud), {
      loteId: params.loteId,
      solicitud: body,
    });
    return respuesta.status(201).send(libro);
  };

  paso = async (solicitud: FastifyRequest<{ Params: ParamsLote; Body: PasoSolicitado }>, respuesta: FastifyReply) => {
    const { params, body } = solicitud;
    const libro = await this.casosDeUso.paso.ejecutar(operadorDe(solicitud), {
      loteId: params.loteId,
      solicitud: body,
    });
    return respuesta.status(201).send(libro);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsMovimiento; Body: SolicitudDeAnulacion }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      movimientoId: solicitud.params.movimientoId,
      solicitud: solicitud.body,
    });
}
