/** Lo que se cosecha entra a la bodega con su siembra como lote. */
import type { Lote } from './datos.js';
import type { Finca } from './finca.js';

export interface CosechaDeLaFinca {
  fecha: string;
  lote: Lote;
  codigo: string;
  cantidad: number;
}

export async function cosechar(finca: Finca, { fecha, lote, codigo, cantidad }: CosechaDeLaFinca): Promise<void> {
  await finca.actores.oficina.post('/api/cultivos/cosechas', {
    ...{ cicloId: finca.ciclos.get(lote), fecha, bodegaId: finca.bodegaId },
    renglones: [{ articuloId: finca.articulos.get(codigo), cantidad: String(cantidad) }],
  });
}
