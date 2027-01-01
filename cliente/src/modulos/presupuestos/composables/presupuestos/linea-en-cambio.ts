import { capturaDeFila, type Captura } from './captura';
import { filasDe, renglonesDe, type Fila } from './filas';
import type { Renglon } from '../../servicios/presupuestos.api';

/** La línea que se cargó en el formulario para cambiarla, como estaba en ese momento. */
export interface LineaCargada {
  captura: Captura;
  huella: string;
}

const huellaDe = (fila: Fila): string => JSON.stringify(renglonesDe(fila));

export function lineaCargada(fila: Fila, meses: readonly string[]): LineaCargada | null {
  const captura = capturaDeFila(fila, meses);
  return captura && { captura, huella: huellaDe(fila) };
}

/**
 * Qué hacer con «Cambiar» después de recargar. `igual`: la línea no cambió. Si cambió y en el formulario no se había
 * escrito nada, se vuelve a cargar; si no, `perdida`: guardar pisaría la corrección con lo de antes.
 */
export function alRecargarLinea(
  cargada: LineaCargada,
  escrita: Captura,
  { renglones, meses }: { renglones: readonly Renglon[]; meses: readonly string[] },
): 'igual' | 'perdida' | LineaCargada {
  const ids = cargada.captura.reemplaza;
  const fila = filasDe(renglones).find((f) => renglonesDe(f).some((r) => ids.includes(r.id)));
  if (fila && huellaDe(fila) === cargada.huella) return 'igual';
  const intacta = JSON.stringify(escrita) === JSON.stringify(cargada.captura);
  return (intacta && fila && lineaCargada(fila, meses)) || 'perdida';
}
