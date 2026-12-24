import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarRetencionesPorEntregar } from '../aplicacion/casos-uso/retenciones/listar-retenciones-por-entregar.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';

export interface CasosDeUsoDeRetenciones {
  listar: ListarRetencionesPorEntregar;
}

/** Traduce las peticiones HTTP de las retenciones; no contiene reglas. */
export class RetencionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRetenciones) {}

  listar = (solicitud: FastifyRequest) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), vistaDeDescuentosDe(solicitud));
}
