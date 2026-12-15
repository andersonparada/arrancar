import type { Recibo } from '../../servicios/planillas.api';

/** Quita tildes y mayúsculas para que «jose» encuentre a «José». */
const sinTildes = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Los recibos cuyo nombre contiene lo escrito, por nombre; sin texto, todos. */
export function buscarRecibos(recibos: Recibo[], texto: string): Recibo[] {
  const buscado = sinTildes(texto.trim());
  return recibos
    .filter((r) => !buscado || sinTildes(r.nombreDelTrabajador).includes(buscado))
    .sort((a, b) => a.nombreDelTrabajador.localeCompare(b.nombreDelTrabajador, 'es'));
}
