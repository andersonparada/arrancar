import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { UsosTraslapados } from './errores-de-uso.js';

/** Lo mínimo de un período para decidir si choca con otro. */
export interface PeriodoDeUso {
  id: string;
  desde: string;
  hasta: string | null;
}

type Rango = Pick<PeriodoDeUso, 'desde' | 'hasta'>;

/** Dos períodos con extremos incluidos (`[]`) se traslapan si cada uno empieza antes de que el otro termine. */
export function seTraslapan(a: Rango, b: Rango): boolean {
  const aEmpiezaAntes = b.hasta === null || a.desde <= b.hasta;
  const bEmpiezaAntes = a.hasta === null || b.desde <= a.hasta;
  return aEmpiezaAntes && bEmpiezaAntes;
}

/**
 * @throws UsosTraslapados si el período choca con alguno de los demás (se ignora el propio, por su id).
 */
export function exigirSinTraslape(periodo: PeriodoDeUso, demas: readonly PeriodoDeUso[]): void {
  if (demas.some((otro) => otro.id !== periodo.id && seTraslapan(periodo, otro))) throw new UsosTraslapados();
}

/** El último día del uso que se reemplaza: la víspera de que empiece el nuevo. */
export const vispera = (fecha: string): string => sumarDias(fecha, -1);

/**
 * El uso que sigue abierto (sin fecha final) y que debe cerrarse la víspera al abrir uno nuevo que también queda
 * abierto. Un período histórico (con fecha final) no cierra nada.
 * @throws UsosTraslapados si el vigente empezó el mismo día o después: no se puede cerrar antes de empezar.
 */
export function usoPorCerrarAlAbrir<T extends PeriodoDeUso>(nuevo: Rango, existentes: readonly T[]): T | null {
  const vigente = existentes.find((uso) => uso.hasta === null);
  if (!vigente || nuevo.hasta !== null) return null;
  if (vigente.desde >= nuevo.desde) throw new UsosTraslapados();
  return vigente;
}

/** El uso que regía justo antes de `desde`: el que empezó más tarde sin pasar de esa fecha. */
export function usoAnteriorA<T extends PeriodoDeUso>(desde: string, existentes: readonly T[]): T | null {
  const anteriores = existentes.filter((uso) => uso.desde < desde);
  return anteriores.reduce<T | null>((ultimo, uso) => (!ultimo || uso.desde > ultimo.desde ? uso : ultimo), null);
}
