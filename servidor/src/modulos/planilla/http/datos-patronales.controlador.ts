import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarDatosPatronales } from '../aplicacion/casos-uso/datos-patronales/guardar-datos-patronales.js';
import type { ObtenerDatosPatronales } from '../aplicacion/casos-uso/datos-patronales/obtener-datos-patronales.js';
import type { DatosPatronalesSolicitados } from './datos-patronales.esquemas-http.js';

export interface CasosDeUsoDeDatosPatronales {
  obtener: ObtenerDatosPatronales;
  guardar: GuardarDatosPatronales;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DatosPatronalesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDatosPatronales) {}

  obtener = (solicitud: FastifyRequest) => this.casosDeUso.obtener.ejecutar(operadorDe(solicitud));

  guardar = (solicitud: FastifyRequest<{ Body: DatosPatronalesSolicitados }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), solicitud.body);
}
