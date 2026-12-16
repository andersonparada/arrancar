import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GrupoDeMovimiento } from '../../../dominio/movimiento-del-hato.js';
import { armarMovimientoDelHato } from '../../../dominio/movimiento-del-hato.js';
import { cabezasDelPeriodo, type FiltroDeCabezasDelPeriodo } from './cabezas-del-periodo.js';
import type { DependenciasDeReportes, ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface MovimientoDelHatoDto {
  desde: string;
  hasta: string;
  grupos: GrupoDeMovimiento[];
  soloFincasAsignadas: boolean;
}

export type FiltroDeMovimientoDelHato = FiltroDeCabezasDelPeriodo;

/** Reporte «Movimiento del hato» (§13): por categoría, el inicial más lo que entró menos lo que salió da el final. */
export class MovimientoDelHatoReporte implements ReporteDeGanaderia<FiltroDeMovimientoDelHato, MovimientoDelHatoDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeMovimientoDelHato): Promise<MovimientoDelHatoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { soloFincasAsignadas, ...entrada } = await cabezasDelPeriodo(this.dependencias, filtro);
      return { desde: filtro.desde, hasta: filtro.hasta, grupos: armarMovimientoDelHato(entrada), soloFincasAsignadas };
    });
  }
}
