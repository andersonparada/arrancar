import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { SeccionDelCuadre } from '../../dominio/cuadre/cuadre-del-periodo.js';

/** Las filas que se muestran por lista; el total real viaja aparte. */
export const FILAS_POR_LISTA_DEL_CUADRE = 500;

export const totalDeLaLista = sql<number>`count(*) over ()`.mapWith(Number);

export const enCentavos = <T extends { total: string; iva: string }>(fila: T) => ({
  ...fila,
  total: aCentavos(fila.total),
  iva: aCentavos(fila.iva),
});

export const aSeccion = <F, T>(
  filas: Array<F & { cantidad: number }>,
  convertir: (fila: F) => T,
): SeccionDelCuadre<T> => ({
  filas: filas.map(({ cantidad: _, ...fila }) => convertir(fila as F)),
  total: filas[0]?.cantidad ?? 0,
});
