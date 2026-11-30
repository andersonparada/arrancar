import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { VerAuxiliarPorTercero } from '../aplicacion/casos-uso/reportes/ver-auxiliar-por-tercero.js';
import type { VerBalanceDeComprobacion } from '../aplicacion/casos-uso/reportes/ver-balance-de-comprobacion.js';
import type { VerCuadraturas } from '../aplicacion/casos-uso/reportes/ver-cuadraturas.js';
import type { VerDiario } from '../aplicacion/casos-uso/reportes/ver-diario.js';
import type { VerHechosSinPartida } from '../aplicacion/casos-uso/reportes/ver-hechos-sin-partida.js';
import type { VerMayor } from '../aplicacion/casos-uso/reportes/ver-mayor.js';
import type { VerPartidasPorOrigen } from '../aplicacion/casos-uso/reportes/ver-partidas-por-origen.js';
import type {
  FiltroDeCuadraturasSolicitado,
  FiltroDeHechosSinPartidaSolicitado,
  FiltroDePartidasPorOrigenSolicitado,
  FiltroDelAuxiliarSolicitado,
  FiltroDelBalanceSolicitado,
  FiltroDelDiarioSolicitado,
  FiltroDelMayorSolicitado,
} from './reportes.esquemas-http.js';

export interface CasosDeUsoDeReportes {
  diario: VerDiario;
  mayor: VerMayor;
  balance: VerBalanceDeComprobacion;
  auxiliar: VerAuxiliarPorTercero;
  hechosSinPartida: VerHechosSinPartida;
  origenes: VerPartidasPorOrigen;
  cuadraturas: VerCuadraturas;
}

/** `limite` es el nombre de la petición para `tamano`. */
const conTamano = <T extends { limite: number }>({ limite, ...filtro }: T) => ({ ...filtro, tamano: limite });

/** Traduce las peticiones HTTP de los reportes a casos de uso; no contiene reglas de negocio. */
export class ReportesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeReportes) {}

  diario = (solicitud: FastifyRequest<{ Querystring: FiltroDelDiarioSolicitado }>) =>
    this.casosDeUso.diario.ejecutar(operadorDe(solicitud), conTamano(solicitud.query));

  mayor = (solicitud: FastifyRequest<{ Querystring: FiltroDelMayorSolicitado }>) =>
    this.casosDeUso.mayor.ejecutar(operadorDe(solicitud), conTamano(solicitud.query));

  balance = (solicitud: FastifyRequest<{ Querystring: FiltroDelBalanceSolicitado }>) =>
    this.casosDeUso.balance.ejecutar(operadorDe(solicitud), solicitud.query);

  auxiliar = (solicitud: FastifyRequest<{ Querystring: FiltroDelAuxiliarSolicitado }>) =>
    this.casosDeUso.auxiliar.ejecutar(operadorDe(solicitud), solicitud.query);

  hechosSinPartida = (solicitud: FastifyRequest<{ Querystring: FiltroDeHechosSinPartidaSolicitado }>) =>
    this.casosDeUso.hechosSinPartida.ejecutar(operadorDe(solicitud), conTamano(solicitud.query));

  origenes = (solicitud: FastifyRequest<{ Querystring: FiltroDePartidasPorOrigenSolicitado }>) =>
    this.casosDeUso.origenes.ejecutar(operadorDe(solicitud), conTamano(solicitud.query));

  cuadraturas = (solicitud: FastifyRequest<{ Querystring: FiltroDeCuadraturasSolicitado }>) =>
    this.casosDeUso.cuadraturas.ejecutar(operadorDe(solicitud), solicitud.query);
}
