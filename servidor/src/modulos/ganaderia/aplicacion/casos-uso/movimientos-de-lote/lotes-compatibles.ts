import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import type { Lote } from '../../../dominio/lote.js';

/** Lo que dos lotes deben compartir para pasarse cabezas: con otra especie o dueño se mezclaría lo que no es igual. */
const DUENO_DE_LAS_CABEZAS = ['especie', 'propiedad', 'propietario', 'porcentajePropio'] as const;
const ORIGEN_DE_LAS_CABEZAS = ['localidadId', ...DUENO_DE_LAS_CABEZAS] as const;

/** @throws MovimientoInvalido si el lote de la otra finca no puede recibir esas cabezas. */
export function exigirMismoDueno({ origen, destino }: { origen: Lote; destino: Lote }): void {
  const de = origen.instantanea();
  const a = destino.instantanea();
  if (DUENO_DE_LAS_CABEZAS.some((campo) => de[campo] !== a[campo]))
    throw new MovimientoInvalido('El lote de destino debe ser de la misma especie y dueño.');
}

/** @throws MovimientoInvalido si no se pueden pasar cabezas entre ellos o el paso no cambia nada. */
export function exigirLotesCompatibles(
  { origen, destino }: { origen: Lote; destino: Lote },
  { categoria, categoriaDestino }: { categoria: string; categoriaDestino: string },
): void {
  if (origen.id.valor === destino.id.valor && categoria === categoriaDestino)
    throw new MovimientoInvalido('Elija otro lote u otra categoría.');
  const de = origen.instantanea();
  const a = destino.instantanea();
  if (ORIGEN_DE_LAS_CABEZAS.some((campo) => de[campo] !== a[campo]))
    throw new MovimientoInvalido('Solo se pasan cabezas entre lotes de la misma finca, especie y dueño.');
}
