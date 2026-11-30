import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CorregirCorte } from '../aplicacion/casos-uso/cortes/corregir-corte.js';
import type { ListarCortes, ObtenerCorte } from '../aplicacion/casos-uso/cortes/consultar-cortes.js';
import type { EliminarCorte } from '../aplicacion/casos-uso/cortes/eliminar-corte.js';
import type { RegistrarCorte } from '../aplicacion/casos-uso/cortes/registrar-corte.js';
import type {
  CorreccionDeCorteSolicitada,
  MotivoDeCorteSolicitado,
  ParamsCorte,
  ParamsCuentaDeCortes,
  RegistroDeCorteSolicitado,
} from './cortes-de-tarjeta.esquemas-http.js';

export interface CasosDeUsoDeCortes {
  listar: ListarCortes;
  obtener: ObtenerCorte;
  registrar: RegistrarCorte;
  corregir: CorregirCorte;
  eliminar: EliminarCorte;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CortesDeTarjetaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCortes) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsCuentaDeCortes }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.cuentaBancariaId);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCorte }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.corteId);

  registrar = async (solicitud: FastifyRequest<{ Body: RegistroDeCorteSolicitado }>, respuesta: FastifyReply) => {
    const { cuentaBancariaId, ...corte } = solicitud.body;
    const registrado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), { cuentaBancariaId, corte });
    return respuesta.status(201).send(registrado);
  };

  corregir = (solicitud: FastifyRequest<{ Params: ParamsCorte; Body: CorreccionDeCorteSolicitada }>) =>
    this.casosDeUso.corregir.ejecutar(operadorDe(solicitud), {
      corteId: solicitud.params.corteId,
      corte: solicitud.body,
    });

  eliminar = async (
    solicitud: FastifyRequest<{ Params: ParamsCorte; Body: MotivoDeCorteSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), {
      corteId: solicitud.params.corteId,
      motivo: solicitud.body.motivo,
    });
    return respuesta.status(204).send();
  };
}
