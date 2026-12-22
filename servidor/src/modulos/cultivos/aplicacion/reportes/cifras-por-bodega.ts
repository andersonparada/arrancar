import type { FilaDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';

/** Lo que el reporte dice cuando deja vacía una cifra porque su numerador y su denominador salen de alcances distintos. */
export const LEYENDA_DE_BODEGAS_PARCIALES =
  'No se calcula: usted no ve todas las bodegas donde se recibió la cosecha (el costo por unidad cosechada, el rendimiento y el peso sobre lo cosechado quedan vacíos).';

/**
 * Una razón con costo o superficie de un alcance (la localidad) y cantidad de otro (las bodegas) sería falsa
 * (NIIF para las Pymes 2.7): sin el alcance total de bodegas esas columnas salen vacías. Las cantidades, los totales y el
 * costo por unidad de superficie siguen saliendo, con el aviso de alcance.
 */
export function sinRazonesParciales(filas: FilaDeReporte[], claves: string[], vista: VistaDeReporte): FilaDeReporte[] {
  if (vista.veTodasLasBodegas) return filas;
  return filas.map((fila) => ({ ...fila, ...Object.fromEntries(claves.map((clave) => [clave, null])) }));
}

/** La leyenda de las cifras vacías, solo cuando el usuario no ve todas las bodegas. */
export const leyendaDeBodegas = (vista: VistaDeReporte): string[] =>
  vista.veTodasLasBodegas ? [] : [LEYENDA_DE_BODEGAS_PARCIALES];

export const LEYENDA_DE_AJUSTES_SIN_CALCULAR =
  'No se calcula: usted no ve todas las bodegas donde se recibió la cosecha';

/**
 * Sin todas las bodegas, el divisor del reparto del ajuste del cierre sería parcial: en los ciclos con ajuste (`conAjuste`)
 * las cifras que dependen de él salen vacías, y esas columnas no se totalizan.
 */
export function sinAjustesParciales(filas: FilaDeReporte[], claves: string[], vista: VistaDeReporte) {
  const vacia = Object.fromEntries(claves.map((clave) => [clave, null]));
  const afectada = (fila: FilaDeReporte) => !vista.veTodasLasBodegas && fila.conAjuste === 'si';
  const hay = filas.some(afectada);
  return {
    filas: filas.map((fila) => (afectada(fila) ? { ...fila, ...vacia } : fila)),
    vaciadas: hay ? claves : [],
    leyenda: hay ? [LEYENDA_DE_AJUSTES_SIN_CALCULAR] : [],
  };
}
