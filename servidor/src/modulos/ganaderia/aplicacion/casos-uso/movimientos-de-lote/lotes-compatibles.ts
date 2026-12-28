import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import type { Lote } from '../../../dominio/lote.js';
import { mismoDueno } from '../../../dominio/propiedad.js';

/** Con otra especie o dueño se mezclaría lo que no es igual. */
function mismasCabezas({ origen, destino }: { origen: Lote; destino: Lote }): boolean {
  const de = origen.instantanea();
  const a = destino.instantanea();
  return de.especie === a.especie && mismoDueno(de, a);
}

/** @throws MovimientoInvalido si el lote de la otra finca no puede recibir esas cabezas. */
export function exigirMismoDueno({ origen, destino }: { origen: Lote; destino: Lote }): void {
  if (!mismasCabezas({ origen, destino }))
    throw new MovimientoInvalido('El lote de destino debe ser de la misma especie y dueño.');
}

/** @throws MovimientoInvalido si no se pueden pasar cabezas entre ellos o el paso no cambia nada. */
export function exigirLotesCompatibles(
  { origen, destino }: { origen: Lote; destino: Lote },
  { categoria, categoriaDestino }: { categoria: string; categoriaDestino: string },
): void {
  if (origen.id.valor === destino.id.valor && categoria === categoriaDestino)
    throw new MovimientoInvalido('Elija otro lote u otra categoría.');
  if (origen.instantanea().localidadId !== destino.instantanea().localidadId || !mismasCabezas({ origen, destino }))
    throw new MovimientoInvalido('Solo se pasan cabezas entre lotes de la misma finca, especie y dueño.');
}
