import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  ConsultarBalanceDeLeche,
  ListarControlesLecheros,
  ListarOrdenos,
  ObtenerControlLechero,
  ObtenerOrdeno,
} from '../aplicacion/casos-uso/leche/consultar-leche.js';
import type { CorregirControlLechero } from '../aplicacion/casos-uso/leche/corregir-control-lechero.js';
import type { CorregirOrdeno } from '../aplicacion/casos-uso/leche/corregir-ordeno.js';
import type { EliminarControlLechero } from '../aplicacion/casos-uso/leche/eliminar-control-lechero.js';
import type { EliminarOrdeno } from '../aplicacion/casos-uso/leche/eliminar-ordeno.js';
import type { RegistrarControlesLecheros } from '../aplicacion/casos-uso/leche/registrar-controles-lecheros.js';
import type { RegistrarControlLechero } from '../aplicacion/casos-uso/leche/registrar-control-lechero.js';
import type { RegistrarOrdeno } from '../aplicacion/casos-uso/leche/registrar-ordeno.js';
import type {
  ControlesEnSerieSolicitados,
  ControlLecheroSolicitado,
  CorreccionDeControlSolicitada,
  CorreccionDeOrdenoSolicitada,
  FiltroDeControlesSolicitado,
  FiltroDelBalanceSolicitado,
  FiltroDeOrdenosSolicitado,
  OrdenoSolicitado,
  ParamsControl,
  ParamsOrdeno,
} from './leche.esquemas-http.js';

export interface CasosDeUsoDeLeche {
  listarOrdenos: ListarOrdenos;
  obtenerOrdeno: ObtenerOrdeno;
  registrarOrdeno: RegistrarOrdeno;
  corregirOrdeno: CorregirOrdeno;
  eliminarOrdeno: EliminarOrdeno;
  balance: ConsultarBalanceDeLeche;
  listarControles: ListarControlesLecheros;
  obtenerControl: ObtenerControlLechero;
  registrarControl: RegistrarControlLechero;
  registrarControlesEnSerie: RegistrarControlesLecheros;
  corregirControl: CorregirControlLechero;
  eliminarControl: EliminarControlLechero;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class LecheControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeLeche) {}

  listarOrdenos = (solicitud: FastifyRequest<{ Querystring: FiltroDeOrdenosSolicitado }>) =>
    this.casosDeUso.listarOrdenos.ejecutar(operadorDe(solicitud), solicitud.query);

  obtenerOrdeno = (solicitud: FastifyRequest<{ Params: ParamsOrdeno }>) =>
    this.casosDeUso.obtenerOrdeno.ejecutar(operadorDe(solicitud), solicitud.params.ordenoId);

  registrarOrdeno = async (solicitud: FastifyRequest<{ Body: OrdenoSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrarOrdeno.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  corregirOrdeno = (solicitud: FastifyRequest<{ Params: ParamsOrdeno; Body: CorreccionDeOrdenoSolicitada }>) =>
    this.casosDeUso.corregirOrdeno.ejecutar(operadorDe(solicitud), {
      ordenoId: solicitud.params.ordenoId,
      solicitud: solicitud.body,
    });

  eliminarOrdeno = async (solicitud: FastifyRequest<{ Params: ParamsOrdeno }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminarOrdeno.ejecutar(operadorDe(solicitud), solicitud.params.ordenoId);
    return respuesta.status(204).send();
  };

  balance = (solicitud: FastifyRequest<{ Querystring: FiltroDelBalanceSolicitado }>) =>
    this.casosDeUso.balance.ejecutar(operadorDe(solicitud), solicitud.query);

  listarControles = (solicitud: FastifyRequest<{ Querystring: FiltroDeControlesSolicitado }>) =>
    this.casosDeUso.listarControles.ejecutar(operadorDe(solicitud), solicitud.query);

  obtenerControl = (solicitud: FastifyRequest<{ Params: ParamsControl }>) =>
    this.casosDeUso.obtenerControl.ejecutar(operadorDe(solicitud), solicitud.params.controlId);

  /** 201 si creó el control; 200 si era el reintento de uno ya guardado. */
  registrarControl = async (solicitud: FastifyRequest<{ Body: ControlLecheroSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrarControl.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(resultado.repetido ? 200 : 201).send(resultado);
  };

  registrarControlesEnSerie = async (
    solicitud: FastifyRequest<{ Body: ControlesEnSerieSolicitados }>,
    respuesta: FastifyReply,
  ) => {
    const registrados = await this.casosDeUso.registrarControlesEnSerie.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send({ controles: registrados });
  };

  corregirControl = (solicitud: FastifyRequest<{ Params: ParamsControl; Body: CorreccionDeControlSolicitada }>) =>
    this.casosDeUso.corregirControl.ejecutar(operadorDe(solicitud), {
      controlId: solicitud.params.controlId,
      solicitud: solicitud.body,
    });

  eliminarControl = async (solicitud: FastifyRequest<{ Params: ParamsControl }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminarControl.ejecutar(operadorDe(solicitud), solicitud.params.controlId);
    return respuesta.status(204).send();
  };
}
