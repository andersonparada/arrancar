import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarProduccionesEsperadas } from '../aplicacion/casos-uso/producciones-esperadas/guardar-producciones-esperadas.js';
import type { ListarProduccionesEsperadas } from '../aplicacion/casos-uso/producciones-esperadas/listar-producciones-esperadas.js';
import type { ParamsCiclo } from './ciclos.esquemas-http.js';
import type { ProduccionesEsperadasSolicitadas } from './producciones-esperadas.esquemas-http.js';

export interface CasosDeUsoDeProduccionesEsperadas {
  listar: ListarProduccionesEsperadas;
  guardar: GuardarProduccionesEsperadas;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ProduccionesEsperadasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeProduccionesEsperadas) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsCiclo }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.cicloId);

  guardar = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: ProduccionesEsperadasSolicitadas }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });
}
