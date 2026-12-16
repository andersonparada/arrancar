import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { CorteDeCabezas, MovimientoDeCabezas } from '../../../dominio/cabezas-del-hato.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import type { Especie } from '../../../dominio/especies.js';
import { fincasDelReporte, type DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeCabezasDelPeriodo {
  desde: string;
  hasta: string;
  localidadId?: string | undefined;
  especie?: Especie | undefined;
}

/** Lo que el hato tenía al inicio y al final de un período y lo que se movió entre los dos, de las fincas del reporte. */
export interface CabezasDelPeriodo {
  inicial: CorteDeCabezas[];
  final: CorteDeCabezas[];
  movimientos: MovimientoDeCabezas[];
  soloFincasAsignadas: boolean;
}

type Lectura = Pick<DependenciasDeReportes, 'hato' | 'localidades' | 'consultas'>;

/**
 * Los cortes y movimientos del período, de las fincas que el operador ve (o de la que pide) y de la especie elegida.
 * El inicial es el final del día anterior a `desde`. Corre dentro de la unidad de trabajo de quien la usa.
 * @throws ReporteInvalido si el período está al revés o pasa de un año.
 */
export async function cabezasDelPeriodo(
  dependencias: Lectura,
  filtro: FiltroDeCabezasDelPeriodo,
): Promise<CabezasDelPeriodo> {
  exigirPeriodo(filtro.desde, filtro.hasta);
  const fincas = await fincasDelReporte(dependencias, filtro.localidadId);
  const { hato, consultas } = dependencias;
  const deLaFinca = <T extends { localidadId: string; especie: Especie }>(filas: T[]): T[] =>
    filas.filter((fila) => fincas.has(fila.localidadId) && (!filtro.especie || fila.especie === filtro.especie));
  return {
    inicial: deLaFinca(await hato.cortesEn(sumarDias(filtro.desde, -1))),
    final: deLaFinca(await hato.cortesEn(filtro.hasta)),
    movimientos: deLaFinca(await hato.movimientosEntre(filtro.desde, filtro.hasta)),
    soloFincasAsignadas: await consultas.alcanceLimitado(),
  };
}
