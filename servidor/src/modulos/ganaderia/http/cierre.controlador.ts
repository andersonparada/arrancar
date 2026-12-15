import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CerrarGanaderia } from '../aplicacion/casos-uso/cierre/cerrar-ganaderia.js';
import type { ConsultarCierre } from '../aplicacion/casos-uso/cierre/consultar-cierre.js';
import type { ReabrirGanaderia } from '../aplicacion/casos-uso/cierre/reabrir-ganaderia.js';
import type { CierreSolicitado, ReaperturaSolicitada } from './cierre.esquemas-http.js';

export interface CasosDeUsoDelCierre {
  consultar: ConsultarCierre;
  cerrar: CerrarGanaderia;
  reabrir: ReabrirGanaderia;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CierreControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDelCierre) {}

  consultar = (solicitud: FastifyRequest) => this.casosDeUso.consultar.ejecutar(operadorDe(solicitud));

  cerrar = (solicitud: FastifyRequest<{ Body: CierreSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.body);

  reabrir = (solicitud: FastifyRequest<{ Body: ReaperturaSolicitada }>) =>
    this.casosDeUso.reabrir.ejecutar(operadorDe(solicitud), solicitud.body);
}
