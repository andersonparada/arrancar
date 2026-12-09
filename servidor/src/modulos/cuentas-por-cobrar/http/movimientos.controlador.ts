import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularMovimiento } from '../aplicacion/casos-uso/movimientos/anular-movimiento.js';
import type { ConfirmarMovimiento } from '../aplicacion/casos-uso/movimientos/confirmar-movimiento.js';
import type { ListarNotasParaConfirmar } from '../aplicacion/casos-uso/movimientos/listar-notas-para-confirmar.js';
import type { ListarMovimientos } from '../aplicacion/casos-uso/movimientos/listar-movimientos.js';
import type { ObtenerMovimiento } from '../aplicacion/casos-uso/movimientos/obtener-movimiento.js';
import type { RechazarMovimiento } from '../aplicacion/casos-uso/movimientos/rechazar-movimiento.js';
import type { RegistrarMovimiento } from '../aplicacion/casos-uso/movimientos/registrar-movimiento.js';
import type {
  AnularMovimientoSolicitado,
  ConfirmarMovimientoSolicitado,
  FiltroDeMovimientosSolicitado,
  ParamsMovimiento,
  RechazarMovimientoSolicitado,
  RegistrarMovimientoSolicitado,
} from './movimientos.esquemas-http.js';

export interface CasosDeUsoDeMovimientos {
  listar: ListarMovimientos;
  obtener: ObtenerMovimiento;
  registrar: RegistrarMovimiento;
  anular: AnularMovimiento;
  confirmar: ConfirmarMovimiento;
  rechazar: RechazarMovimiento;
  notasParaConfirmar: ListarNotasParaConfirmar;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class MovimientosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeMovimientos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeMovimientosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      turnoId: solicitud.query.turnoId ?? null,
      cajaId: solicitud.query.cajaId ?? null,
      tipo: solicitud.query.tipo ?? null,
      confirmacion: solicitud.query.confirmacion ?? null,
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsMovimiento }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.movimientoId);

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarMovimientoSolicitado }>, respuesta: FastifyReply) => {
    const movimiento = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(movimiento);
  };

  anular = async (
    solicitud: FastifyRequest<{ Params: ParamsMovimiento; Body: AnularMovimientoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      movimientoId: solicitud.params.movimientoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(204).send();
  };

  notasParaConfirmar = (solicitud: FastifyRequest<{ Params: ParamsMovimiento }>) =>
    this.casosDeUso.notasParaConfirmar.ejecutar(operadorDe(solicitud), solicitud.params.movimientoId);

  confirmar = (solicitud: FastifyRequest<{ Params: ParamsMovimiento; Body: ConfirmarMovimientoSolicitado }>) =>
    this.casosDeUso.confirmar.ejecutar(operadorDe(solicitud), {
      movimientoId: solicitud.params.movimientoId,
      solicitud: solicitud.body,
    });

  rechazar = (solicitud: FastifyRequest<{ Params: ParamsMovimiento; Body: RechazarMovimientoSolicitado }>) =>
    this.casosDeUso.rechazar.ejecutar(operadorDe(solicitud), {
      movimientoId: solicitud.params.movimientoId,
      solicitud: solicitud.body ?? undefined,
    });
}
