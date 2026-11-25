import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { SolicitarMovimiento } from '../aplicacion/casos-uso/solicitudes/solicitar-movimiento.js';
import type { SolicitudSolicitada } from './solicitudes.esquemas-http.js';

export interface CasosDeUsoDeSolicitudes {
  solicitar: SolicitarMovimiento;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SolicitudesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSolicitudes) {}

  solicitar = async (solicitud: FastifyRequest<{ Body: SolicitudSolicitada }>, respuesta: FastifyReply) => {
    const creada = await this.casosDeUso.solicitar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(creada);
  };
}
