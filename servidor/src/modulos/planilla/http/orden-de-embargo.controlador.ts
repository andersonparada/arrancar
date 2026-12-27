import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarEntrega } from '../aplicacion/casos-uso/embargos/cambiar-entrega.js';
import type { CompletarDatosDelOficio } from '../aplicacion/casos-uso/embargos/completar-datos-del-oficio.js';
import type { ListarContinuables } from '../aplicacion/casos-uso/embargos/listar-continuables.js';
import type { CorregirRecepcion } from '../aplicacion/casos-uso/embargos/corregir-recepcion.js';
import type { CorregirClase } from '../aplicacion/casos-uso/embargos/corregir-clase.js';
import type { CorregirLoQuePide } from '../aplicacion/casos-uso/embargos/corregir-lo-que-pide.js';
import type { VerLaClase } from '../aplicacion/casos-uso/embargos/ver-la-clase.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';
import type {
  ClaseSolicitada,
  ConsultaDeLaClase,
  ConsultaDeContinuables,
  LoQuePideSolicitado,
  EntregaSolicitada,
  OficioSolicitado,
  ParamsDeOrden,
  RecepcionSolicitada,
} from './embargos.esquemas-http.js';

export interface CasosDeUsoDeLaOrden {
  completarDatos: CompletarDatosDelOficio;
  cambiarEntrega: CambiarEntrega;
  corregirRecepcion: CorregirRecepcion;
  continuables: ListarContinuables;
  corregirLoQuePide: CorregirLoQuePide;
  corregirClase: CorregirClase;
  verLaClase: VerLaClase;
}

/** Traduce las peticiones que cambian la orden de un embargo; no contiene reglas. */
export class OrdenDeEmbargoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeLaOrden) {}

  continuables = (solicitud: FastifyRequest<{ Querystring: ConsultaDeContinuables }>) =>
    this.casosDeUso.continuables.ejecutar(operadorDe(solicitud), {
      ...solicitud.query,
      vista: vistaDeDescuentosDe(solicitud),
    });

  completarDatos = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: OficioSolicitado }>) =>
    this.casosDeUso.completarDatos.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  cambiarEntrega = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: EntregaSolicitada }>) =>
    this.casosDeUso.cambiarEntrega.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  corregirRecepcion = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: RecepcionSolicitada }>) =>
    this.casosDeUso.corregirRecepcion.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  corregirLoQuePide = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: LoQuePideSolicitado }>) =>
    this.casosDeUso.corregirLoQuePide.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  verLaClase = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Querystring: ConsultaDeLaClase }>) =>
    this.casosDeUso.verLaClase.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      ...solicitud.query,
      vista: vistaDeDescuentosDe(solicitud),
    });

  corregirClase = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: ClaseSolicitada }>) =>
    this.casosDeUso.corregirClase.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
}
