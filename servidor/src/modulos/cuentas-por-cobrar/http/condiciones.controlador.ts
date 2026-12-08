import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarCondicionesDeCredito } from '../aplicacion/casos-uso/condiciones/guardar-condiciones-de-credito.js';
import type { ObtenerCondicionesDeCredito } from '../aplicacion/casos-uso/condiciones/obtener-condiciones-de-credito.js';
import {
  cambioDeCondicionesDe,
  type CambioDeCondicionesSolicitado,
  type ParamsDeCliente,
} from './condiciones.esquemas-http.js';

export interface CasosDeUsoDeCondiciones {
  obtener: ObtenerCondicionesDeCredito;
  guardar: GuardarCondicionesDeCredito;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CondicionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCondiciones) {}

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeCliente }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.clienteId);

  guardar = (solicitud: FastifyRequest<{ Params: ParamsDeCliente; Body: CambioDeCondicionesSolicitado }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      clienteId: solicitud.params.clienteId,
      cambio: cambioDeCondicionesDe(solicitud.body),
    });
}
