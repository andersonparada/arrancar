import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CargarSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/cargar-saldo-inicial-del-ciclo.js';
import type { CorregirSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/corregir-saldo-inicial-del-ciclo.js';
import type { DesligarActivoDePlantacion } from '../aplicacion/casos-uso/carga-inicial/desligar-activo-de-plantacion.js';
import type { ObtenerCargaInicialDePlantacion } from '../aplicacion/casos-uso/carga-inicial/obtener-carga-inicial-de-plantacion.js';
import type { LigarPlantacionAActivoExistente } from '../aplicacion/casos-uso/carga-inicial/ligar-plantacion-a-activo-existente.js';
import type { ObtenerSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/obtener-saldo-inicial-del-ciclo.js';
import type { QuitarSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/quitar-saldo-inicial-del-ciclo.js';
import type { ParamsPlantacion } from './plantaciones.esquemas-http.js';
import type { ParamsCiclo } from './ciclos.esquemas-http.js';
import type {
  ActivoExistenteSolicitado,
  CorreccionDeSaldoInicialSolicitada,
  MotivoDeCargaSolicitado,
  SaldoInicialSolicitado,
} from './carga-inicial.esquemas-http.js';

export interface CasosDeUsoDeCargaInicial {
  cargarSaldo: CargarSaldoInicialDelCiclo;
  obtenerSaldo: ObtenerSaldoInicialDelCiclo;
  obtenerDePlantacion: ObtenerCargaInicialDePlantacion;
  ligarActivo: LigarPlantacionAActivoExistente;
  corregirSaldo: CorregirSaldoInicialDelCiclo;
  quitarSaldo: QuitarSaldoInicialDelCiclo;
  desligarActivo: DesligarActivoDePlantacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CargaInicialControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCargaInicial) {}

  obtenerSaldo = (solicitud: FastifyRequest<{ Params: ParamsCiclo }>) =>
    this.casosDeUso.obtenerSaldo.ejecutar(operadorDe(solicitud), { cicloId: solicitud.params.cicloId });

  obtenerDePlantacion = (solicitud: FastifyRequest<{ Params: ParamsPlantacion }>) =>
    this.casosDeUso.obtenerDePlantacion.ejecutar(operadorDe(solicitud), solicitud.params.plantacionId);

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

  corregirSaldo = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: CorreccionDeSaldoInicialSolicitada }>) =>
    this.casosDeUso.corregirSaldo.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });

  quitarSaldo = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: MotivoDeCargaSolicitado }>) =>
    this.casosDeUso.quitarSaldo.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });

  desligarActivo = (solicitud: FastifyRequest<{ Params: ParamsPlantacion; Body: MotivoDeCargaSolicitado }>) =>
    this.casosDeUso.desligarActivo.ejecutar(operadorDe(solicitud), {
      plantacionId: solicitud.params.plantacionId,
      solicitud: solicitud.body,
    });
}
