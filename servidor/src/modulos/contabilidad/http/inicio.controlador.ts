import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { VistaPreviaDeAperturas } from '../aplicacion/casos-uso/apertura/vista-previa-de-aperturas.js';
import type { ArmarAperturasDelInicio } from '../aplicacion/casos-uso/inicio/armar-aperturas-del-inicio.js';
import type { GuardarInicio } from '../aplicacion/casos-uso/inicio/guardar-inicio.js';
import type { ObtenerInicio } from '../aplicacion/casos-uso/inicio/obtener-inicio.js';
import type { ArmadoSolicitado, InicioSolicitado, VistaPreviaSolicitada } from './inicio.esquemas-http.js';

export interface CasosDeUsoDeInicio {
  obtener: ObtenerInicio;
  guardar: GuardarInicio;
  vistaPrevia: VistaPreviaDeAperturas;
  armarAperturas: ArmarAperturasDelInicio;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class InicioControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeInicio) {}

  obtener = (solicitud: FastifyRequest) => this.casosDeUso.obtener.ejecutar(operadorDe(solicitud));

  guardar = (solicitud: FastifyRequest<{ Body: InicioSolicitado }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), solicitud.body);

  armarAperturas = (solicitud: FastifyRequest<{ Body: ArmadoSolicitado }>) =>
    this.casosDeUso.armarAperturas.ejecutar(operadorDe(solicitud), solicitud.body?.motivo);

  vistaPrevia = (solicitud: FastifyRequest<{ Querystring: VistaPreviaSolicitada }>) =>
    this.casosDeUso.vistaPrevia.ejecutar(operadorDe(solicitud), solicitud.query.fecha);
}
