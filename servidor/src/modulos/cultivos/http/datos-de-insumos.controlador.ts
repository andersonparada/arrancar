import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarDatosDeInsumo } from '../aplicacion/casos-uso/datos-de-insumos/guardar-datos-de-insumo.js';
import type { ListarDatosDeInsumos } from '../aplicacion/casos-uso/datos-de-insumos/listar-datos-de-insumos.js';
import type { DatosDeInsumoSolicitados, ParamsDatosDeInsumo } from './datos-de-insumos.esquemas-http.js';

export interface CasosDeUsoDeDatosDeInsumos {
  listar: ListarDatosDeInsumos;
  guardar: GuardarDatosDeInsumo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DatosDeInsumosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDatosDeInsumos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  guardar = (solicitud: FastifyRequest<{ Params: ParamsDatosDeInsumo; Body: DatosDeInsumoSolicitados }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      articuloId: solicitud.params.articuloId,
    });
}
