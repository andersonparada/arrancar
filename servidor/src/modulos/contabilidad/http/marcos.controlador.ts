import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarMarco } from '../aplicacion/casos-uso/marcos/cambiar-marco.js';
import type { ListarMarcos } from '../aplicacion/casos-uso/marcos/listar-marcos.js';
import type { MarcoSolicitado, ParamsDeMarco } from './marcos.esquemas-http.js';

export interface CasosDeUsoDeMarcos {
  listar: ListarMarcos;
  cambiar: CambiarMarco;
}

/** Traduce las peticiones HTTP de los marcos contables a casos de uso; no contiene reglas de negocio. */
export class MarcosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeMarcos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  cambiar = (solicitud: FastifyRequest<{ Params: ParamsDeMarco; Body: MarcoSolicitado }>) =>
    this.casosDeUso.cambiar.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, solicitud.body);
}
