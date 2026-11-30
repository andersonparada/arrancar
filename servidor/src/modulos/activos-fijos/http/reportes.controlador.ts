import type { FastifyRequest } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  FiltroDeBodegaSolicitado,
  FiltroDeDepreciacionSolicitado,
  FiltroDeExistenciasSolicitado,
  FiltroDeMovimientosSolicitado,
  FiltroDeRegistroSolicitado,
  FiltroDeResponsivaSolicitado,
  FiltroDeRevisionSolicitado,
  FiltroDelCuadroSolicitado,
  FiltroPorUbicacionSolicitado,
} from './reportes.esquemas-http.js';

/** Un reporte: recibe el filtro de la consulta y devuelve sus datos. */
export interface Reporte<Filtro, Resultado = unknown> {
  ejecutar(operador: Operador, filtro: Filtro): Promise<Resultado>;
}

/** Los reportes de §13 y de AFI-7. */
export interface CasosDeUsoDeReportes {
  registro: Reporte<FiltroDeRegistroSolicitado>;
  depreciacion: Reporte<FiltroDeDepreciacionSolicitado>;
  cuadro: Reporte<FiltroDelCuadroSolicitado>;
  porUbicacion: Reporte<FiltroPorUbicacionSolicitado>;
  movimientos: Reporte<FiltroDeMovimientosSolicitado>;
  totalmenteDepreciados: Reporte<FiltroDeRevisionSolicitado>;
  obras: Reporte<FiltroDeRevisionSolicitado>;
  existencias: Reporte<FiltroDeExistenciasSolicitado>;
  enBodega: Reporte<FiltroDeBodegaSolicitado>;
  responsiva: Reporte<FiltroDeResponsivaSolicitado>;
}

/** La respuesta de un reporte a partir de la consulta de la solicitud. */
const responder =
  <Consulta>(reporte: () => Reporte<Consulta>) =>
  (solicitud: FastifyRequest<{ Querystring: Consulta }>) =>
    reporte().ejecutar(operadorDe(solicitud), solicitud.query as Consulta);

/** Traduce las peticiones de los reportes de Activos fijos a sus casos de uso; no contiene reglas de negocio. */
export class ReportesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeReportes) {}

  registro = responder(() => this.casosDeUso.registro);
  depreciacion = responder(() => this.casosDeUso.depreciacion);
  cuadro = responder(() => this.casosDeUso.cuadro);
  porUbicacion = responder(() => this.casosDeUso.porUbicacion);
  movimientos = responder(() => this.casosDeUso.movimientos);
  totalmenteDepreciados = responder(() => this.casosDeUso.totalmenteDepreciados);
  obras = responder(() => this.casosDeUso.obras);
  existencias = responder(() => this.casosDeUso.existencias);
  enBodega = responder(() => this.casosDeUso.enBodega);
  responsiva = responder(() => this.casosDeUso.responsiva);
}
