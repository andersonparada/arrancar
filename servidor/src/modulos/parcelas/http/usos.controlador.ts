import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirUso } from '../aplicacion/casos-uso/usos/abrir-uso.js';
import type { CerrarUso } from '../aplicacion/casos-uso/usos/cerrar-uso.js';
import type { EliminarUso } from '../aplicacion/casos-uso/usos/eliminar-uso.js';
import type { CierreDeUsoSolicitado, ParamsDeParcelaUso, ParamsUso, UsoSolicitado } from './usos.esquemas-http.js';

export interface CasosDeUsoDeUsos {
  abrir: AbrirUso;
  cerrar: CerrarUso;
  eliminar: EliminarUso;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class UsosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeUsos) {}

  abrir = async (
    solicitud: FastifyRequest<{ Params: ParamsDeParcelaUso; Body: UsoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const ficha = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), {
      parcelaId: solicitud.params.parcelaId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(ficha);
  };

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsUso; Body: CierreDeUsoSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), {
      usoId: solicitud.params.usoId,
      solicitud: solicitud.body,
    });

  eliminar = (solicitud: FastifyRequest<{ Params: ParamsUso }>) =>
    this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.usoId);
}
