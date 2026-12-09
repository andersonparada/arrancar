import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { SolicitarAutorizacion } from '../aplicacion/casos-uso/autorizaciones/solicitar-autorizacion.js';
import type { SolicitarAutorizacionSolicitado } from './autorizaciones.esquemas-http.js';

export interface CasosDeUsoDeAutorizaciones {
  solicitar: SolicitarAutorizacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AutorizacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAutorizaciones) {}

  solicitar = async (solicitud: FastifyRequest<{ Body: SolicitarAutorizacionSolicitado }>, respuesta: FastifyReply) => {
    const concedida = await this.casosDeUso.solicitar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(concedida);
  };
}
