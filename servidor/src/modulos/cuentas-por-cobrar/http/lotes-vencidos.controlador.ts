import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { VerLotesVencidos } from '../aplicacion/casos-uso/lotes-vencidos/ver-lotes-vencidos.js';
import type { SalidaConVencidosSolicitada } from './lotes-vencidos.esquemas-http.js';

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class LotesVencidosControlador {
  constructor(private readonly casosDeUso: { ver: VerLotesVencidos }) {}

  ver = (solicitud: FastifyRequest<{ Body: SalidaConVencidosSolicitada }>) =>
    this.casosDeUso.ver.ejecutar(operadorDe(solicitud), solicitud.body);
}
