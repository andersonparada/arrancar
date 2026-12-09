import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarPotrero } from '../aplicacion/casos-uso/potreros/guardar-potrero.js';
import type { ListarPotreros } from '../aplicacion/casos-uso/potreros/listar-potreros.js';
import type { ObtenerPotrero } from '../aplicacion/casos-uso/potreros/obtener-potrero.js';
import type { ParamsPotrero, PotreroSolicitado } from './potreros.esquemas-http.js';

export interface CasosDeUsoDePotreros {
  listar: ListarPotreros;
  obtener: ObtenerPotrero;
  guardar: GuardarPotrero;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PotrerosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePotreros) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPotrero }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.parcelaId);

  guardar = (solicitud: FastifyRequest<{ Params: ParamsPotrero; Body: PotreroSolicitado }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      parcelaId: solicitud.params.parcelaId,
      solicitud: solicitud.body,
    });
}
