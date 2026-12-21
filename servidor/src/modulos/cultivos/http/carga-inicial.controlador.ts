import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CargarSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/cargar-saldo-inicial-del-ciclo.js';
import type { LigarPlantacionAActivoExistente } from '../aplicacion/casos-uso/carga-inicial/ligar-plantacion-a-activo-existente.js';
import type { ParamsPlantacion } from './plantaciones.esquemas-http.js';
import type { ParamsCiclo } from './ciclos.esquemas-http.js';
import type { ActivoExistenteSolicitado, SaldoInicialSolicitado } from './carga-inicial.esquemas-http.js';

export interface CasosDeUsoDeCargaInicial {
  cargarSaldo: CargarSaldoInicialDelCiclo;
  ligarActivo: LigarPlantacionAActivoExistente;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CargaInicialControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCargaInicial) {}

  cargarSaldo = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: SaldoInicialSolicitado }>) =>
    this.casosDeUso.cargarSaldo.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });

  ligarActivo = (solicitud: FastifyRequest<{ Params: ParamsPlantacion; Body: ActivoExistenteSolicitado }>) =>
    this.casosDeUso.ligarActivo.ejecutar(operadorDe(solicitud), {
      plantacionId: solicitud.params.plantacionId,
      solicitud: solicitud.body,
    });
}
