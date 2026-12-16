import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GrupoDeMortalidad } from '../../../dominio/mortalidad.js';
import { armarMortalidad } from '../../../dominio/mortalidad.js';
import { cabezasDelPeriodo, type FiltroDeCabezasDelPeriodo } from './cabezas-del-periodo.js';
import type { DependenciasDeReportes, ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface MortalidadDto {
  desde: string;
  hasta: string;
  grupos: GrupoDeMortalidad[];
  soloFincasAsignadas: boolean;
}

/** Reporte «Mortalidad» (§13): por categoría y causa, el porcentaje sobre el promedio de cabezas del período. */
export class MortalidadReporte implements ReporteDeGanaderia<FiltroDeCabezasDelPeriodo, MortalidadDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeCabezasDelPeriodo): Promise<MortalidadDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { soloFincasAsignadas, ...entrada } = await cabezasDelPeriodo(this.dependencias, filtro);
      return { desde: filtro.desde, hasta: filtro.hasta, grupos: armarMortalidad(entrada), soloFincasAsignadas };
    });
  }
}
