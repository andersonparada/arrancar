import type { RegistrarAplicacionDeLote } from '../aplicacion/casos-uso/sanidad/registrar-aplicacion-de-lote.js';
import type { ParamsLote } from './lotes.esquemas-http.js';
import type { AplicacionDeLoteSolicitada } from './sanidad.esquemas-http.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularAplicacion } from '../aplicacion/casos-uso/sanidad/anular-aplicacion.js';
import type {
  AnimalesEnRetiro,
  ListarAplicaciones,
  ObtenerAplicacion,
  SanidadDelAnimal,
} from '../aplicacion/casos-uso/sanidad/consultar-sanidad.js';
import type { EliminarAplicacion } from '../aplicacion/casos-uso/sanidad/eliminar-aplicacion.js';
import type { RegistrarAplicacion } from '../aplicacion/casos-uso/sanidad/registrar-aplicacion.js';
import type { RegistrarAplicaciones } from '../aplicacion/casos-uso/sanidad/registrar-aplicaciones.js';
import type {
  AnulacionDeAplicacionSolicitada,
  AplicacionesEnSerieSolicitadas,
  AplicacionSolicitada,
  FiltroDeAplicacionesSolicitado,
  FiltroDeEnRetiroSolicitado,
  ParamsAplicacion,
  ParamsSanidadDelAnimal,
} from './sanidad.esquemas-http.js';

export interface CasosDeUsoDeSanidad {
  listar: ListarAplicaciones;
  obtener: ObtenerAplicacion;
  enRetiro: AnimalesEnRetiro;
  sanidadDelAnimal: SanidadDelAnimal;
  registrar: RegistrarAplicacion;
  registrarEnSerie: RegistrarAplicaciones;
  registrarEnLote: RegistrarAplicacionDeLote;
  anular: AnularAplicacion;
  eliminar: EliminarAplicacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SanidadControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSanidad) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeAplicacionesSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsAplicacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.aplicacionId);

  enRetiro = (solicitud: FastifyRequest<{ Querystring: FiltroDeEnRetiroSolicitado }>) =>
    this.casosDeUso.enRetiro.ejecutar(operadorDe(solicitud), solicitud.query);

  sanidadDelAnimal = (solicitud: FastifyRequest<{ Params: ParamsSanidadDelAnimal }>) =>
    this.casosDeUso.sanidadDelAnimal.ejecutar(operadorDe(solicitud), solicitud.params.animalId);

  /** 201 si creó la aplicación; 200 si era el reintento de una ya guardada. */
  registrar = async (solicitud: FastifyRequest<{ Body: AplicacionSolicitada }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  registrarEnLote = async (
    solicitud: FastifyRequest<{ Params: ParamsLote; Body: AplicacionDeLoteSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const resultado = await this.casosDeUso.registrarEnLote.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      loteId: solicitud.params.loteId,
    });
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  registrarEnSerie = async (
    solicitud: FastifyRequest<{ Body: AplicacionesEnSerieSolicitadas }>,
    respuesta: FastifyReply,
  ) => {
    const registradas = await this.casosDeUso.registrarEnSerie.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send({ aplicaciones: registradas });
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsAplicacion; Body: AnulacionDeAplicacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      aplicacionId: solicitud.params.aplicacionId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsAplicacion }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.aplicacionId);
    return respuesta.status(204).send();
  };
}
