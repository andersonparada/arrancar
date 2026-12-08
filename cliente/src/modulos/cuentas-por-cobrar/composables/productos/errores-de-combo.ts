import type { ComponenteEnEdicion } from './edicion-de-producto';

/**
 * El error que el servidor dio a una línea del combo. Las líneas sin producto no se mandan, así que su posición en
 * el servidor es la de las líneas con producto que la preceden.
 */
export function errorDeComponente(
  errores: Record<string, string>,
  componentes: ComponenteEnEdicion[],
  { indice, campo }: { indice: number; campo: 'cantidad' | 'productoId' },
): string | undefined {
  const posicion = componentes.slice(0, indice).filter((componente) => componente.productoId).length;
  if (!componentes[indice]?.productoId) return undefined;
  return errores[`componentes.${posicion}.${campo}`];
}
