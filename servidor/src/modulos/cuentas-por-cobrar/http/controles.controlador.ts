import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarControles } from '../aplicacion/casos-uso/controles/guardar-controles.js';
import type { ObtenerControles } from '../aplicacion/casos-uso/controles/obtener-controles.js';
import type { ControlesDeVentas } from '../dominio/controles-de-ventas.js';
import type { ControlesSolicitados } from './controles.esquemas-http.js';

export interface CasosDeUsoDeControles {
  obtener: ObtenerControles;
  guardar: GuardarControles;
}

/** Traduce la pantalla «Controles de ventas y caja» (ver y guardar los de la empresa) a casos de uso. */
export class ControlesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeControles) {}

  obtener = (solicitud: FastifyRequest) => this.casosDeUso.obtener.ejecutar(operadorDe(solicitud));

  guardar = (solicitud: FastifyRequest<{ Body: ControlesSolicitados }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), solicitud.body as ControlesDeVentas);
}
