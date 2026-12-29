import type { Concepto } from '../../servicios/conceptos.api';

/** Los conceptos con que se anota lo producido, por nombre. */
export const conceptosPorUnidad = (conceptos: readonly Concepto[]): { valor: string; texto: string }[] =>
  conceptos
    .filter((c) => c.activo && c.tipo === 'ingreso' && c.formaDeCalculo === 'por_unidad')
    .map((c) => ({ valor: c.id, texto: c.nombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
