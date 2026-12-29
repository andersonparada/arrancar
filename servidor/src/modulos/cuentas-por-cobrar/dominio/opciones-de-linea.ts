import type { EleccionDeRenglon } from '../../core/contratos/produccion.contratos.js';

/** Lo que se elige o se quita de algo que se hace al momento; `productoId`, el componente de un combo. */
export interface OpcionPedida extends EleccionDeRenglon {
  productoId?: string | null;
}

export interface ConOpciones {
  opciones?: OpcionPedida[] | undefined;
}

/** A cada fila (la línea y, en un combo, sus componentes) le toca lo elegido de su producto. */
export function conSusOpciones<Fila extends { productoId: string }>(
  pedidas: readonly OpcionPedida[] | undefined,
  filas: Fila[],
): (Fila & ConOpciones)[] {
  if (!pedidas?.length) return filas;
  const esCombo = filas.length > 1;
  return filas.map((fila) => {
    const suyas = pedidas.filter(
      ({ productoId }) => (esCombo ? productoId : (productoId ?? fila.productoId)) === fila.productoId,
    );
    return suyas.length ? { ...fila, opciones: suyas } : fila;
  });
}

/** Las elecciones como las entiende Producción, sin el producto. */
export const comoElecciones = (opciones: readonly OpcionPedida[]): EleccionDeRenglon[] =>
  opciones.map(({ renglonId, articulos, sin }) => ({ renglonId, articulos, sin }));
