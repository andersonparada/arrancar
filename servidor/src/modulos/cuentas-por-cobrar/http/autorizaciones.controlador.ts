import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ObtenerCajaDeAutorizaciones } from '../aplicacion/casos-uso/autorizaciones/obtener-caja-de-autorizaciones.js';
import type { SolicitarAutorizacion } from '../aplicacion/casos-uso/autorizaciones/solicitar-autorizacion.js';
import type { VerQuienAutoriza } from '../aplicacion/casos-uso/autorizaciones/ver-quien-autoriza.js';
import type { QuienAutorizaPreguntado, SolicitarAutorizacionSolicitado } from './autorizaciones.esquemas-http.js';

export interface CasosDeUsoDeAutorizaciones {
  solicitar: SolicitarAutorizacion;
  obtenerCaja: ObtenerCajaDeAutorizaciones;
  quienAutoriza: VerQuienAutoriza;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AutorizacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAutorizaciones) {}

  caja = async (solicitud: FastifyRequest) => this.casosDeUso.obtenerCaja.ejecutar(operadorDe(solicitud), undefined);

  quien = async (solicitud: FastifyRequest<{ Querystring: QuienAutorizaPreguntado }>) =>
    this.casosDeUso.quienAutoriza.ejecutar(operadorDe(solicitud), solicitud.query);

  solicitar = async (solicitud: FastifyRequest<{ Body: SolicitarAutorizacionSolicitado }>, respuesta: FastifyReply) => {
    const concedida = await this.casosDeUso.solicitar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(concedida);
  };
}
