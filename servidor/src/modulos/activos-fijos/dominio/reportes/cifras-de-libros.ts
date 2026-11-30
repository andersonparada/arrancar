import type { TipoDeRegistro } from '../tipos-de-activo.js';

/** Lo que un activo costó y lleva depreciado en cada libro, en centavos (de él salen todas las cifras de los reportes). */
export interface EntradaDeLibros {
  costoCentavos: number;
  baseFiscalCentavos: number;
  acumuladaContableCentavos: number;
  acumuladaFiscalCentavos: number;
}

/** El valor de un activo en cada libro y lo que los separa (§13, cuadro fiscal y contable). */
export interface CifrasDeLibros {
  /** Costo menos la depreciación acumulada contable. */
  valorEnLibrosCentavos: number;
  /** Base fiscal menos la depreciación acumulada fiscal. */
  valorFiscalPorDepreciarCentavos: number;
  /** Valor en libros menos valor fiscal por depreciar: positiva si el libro vale más que el fiscal. */
  diferenciaTemporariaCentavos: number;
}

/** Las cifras de los dos libros de un activo. */
export function cifrasDeLibros(entrada: EntradaDeLibros): CifrasDeLibros {
  const valorEnLibrosCentavos = entrada.costoCentavos - entrada.acumuladaContableCentavos;
  const valorFiscalPorDepreciarCentavos = entrada.baseFiscalCentavos - entrada.acumuladaFiscalCentavos;
  return {
    valorEnLibrosCentavos,
    valorFiscalPorDepreciarCentavos,
    diferenciaTemporariaCentavos: valorEnLibrosCentavos - valorFiscalPorDepreciarCentavos,
  };
}

/**
 * El activo fijo neto contable (costo menos depreciación acumulada contable) de varios activos: la cifra que el ISO
 * toma del cierre del año anterior (A2). Solo es una cifra: el reporte no calcula el impuesto.
 */
export function activoNetoContable(activos: readonly EntradaDeLibros[]): number {
  return activos.reduce((suma, activo) => suma + cifrasDeLibros(activo).valorEnLibrosCentavos, 0);
}

/** El activo ya no tiene nada que depreciar en el libro contable y sigue en uso (§13, «totalmente depreciados»). */
export function estaTotalmenteDepreciado(entrada: EntradaDeLibros, valorResidualCentavos: number): boolean {
  return entrada.costoCentavos > 0 && cifrasDeLibros(entrada).valorEnLibrosCentavos <= valorResidualCentavos;
}

/**
 * El valor en libros que muestran los reportes de bienes de uso: lo que no es un `activo` (control o de terceros) no está
 * en el balance, así que su valor contable es cero aunque tenga costo de referencia.
 */
export function valorEnLibrosDelBien(entrada: EntradaDeLibros & { tipoDeRegistro: TipoDeRegistro }): number {
  return entrada.tipoDeRegistro === 'activo' ? cifrasDeLibros(entrada).valorEnLibrosCentavos : 0;
}
