import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularBaja } from '../aplicacion/casos-uso/bajas/anular-baja.js';
import type { ListarBajas, ObtenerBaja } from '../aplicacion/casos-uso/bajas/consultar-bajas.js';
import type { RegistrarBaja } from '../aplicacion/casos-uso/bajas/registrar-baja.js';
import type { BajaSolicitada, FiltroDeBajasSolicitado, ParamsBaja } from './bajas.esquemas-http.js';
import type { AnulacionSolicitada } from './compras.esquemas-http.js';

export interface CasosDeUsoDeBajas {
  listar: ListarBajas;
  obtener: ObtenerBaja;
  registrar: RegistrarBaja;
  anular: AnularBaja;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class BajasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeBajas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeBajasSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsBaja }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.bajaId);

  registrar = async (solicitud: FastifyRequest<{ Body: BajaSolicitada }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(resultado);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsBaja; Body: AnulacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      bajaId: solicitud.params.bajaId,
      solicitud: solicitud.body,
    });
}
