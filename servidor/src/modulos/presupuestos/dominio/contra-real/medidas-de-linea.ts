import type { MedidaDelLibro } from './entrada.js';

/** Las marcas de una línea del Libro de compras que deciden contra qué se compara. */
export type MarcasDeLinea = {
  esActivoFijo: boolean;
  esInventario: boolean;
  /** Su costo está en el puente de inventario: aún no es gasto. */
  enPuente: boolean;
  /** De una nota de débito por intereses: es gasto, nunca compra. */
  intereses: boolean;
};

/**
 * En qué secciones cuenta una línea. Lo de inventario con Inventarios apagado es a la vez gasto (así se contabiliza) y
 * compra: van en secciones que no se suman.
 */
export function medidasDe({ esActivoFijo, esInventario, enPuente, intereses }: MarcasDeLinea): MedidaDelLibro[] {
  if (esActivoFijo) return ['inversion'];
  const gasto: MedidaDelLibro[] = !enPuente || intereses ? ['gasto'] : [];
  const compra: MedidaDelLibro[] = esInventario && !intereses ? ['compra'] : [];
  return [...gasto, ...compra];
}
