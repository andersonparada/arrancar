import type { TipoDeInventario } from '../../servicios/articulos.api';
import type { ExistenciaAlCierre } from '../../servicios/cierres.api';
import { sumarDecimales } from '../compartido/cantidades';
import { ETIQUETAS_DE_TIPO } from '../compartido/etiquetas';

/** Los renglones de un tipo de inventario con su valor (`null` si el usuario no ve costos). */
export interface GrupoDeExistencias {
  tipoDeInventario: TipoDeInventario;
  etiqueta: string;
  renglones: ExistenciaAlCierre[];
  valor: string | null;
}

const porTexto = (a: string, b: string) => a.localeCompare(b, 'es');

const coincide = (renglon: ExistenciaAlCierre, texto: string): boolean =>
  `${renglon.articuloCodigo} ${renglon.articuloNombre}`.toLowerCase().includes(texto);

/** Los renglones de una bodega (o de todas) cuyo artículo contiene el texto en su código o nombre. */
export function filtrarExistencias(
  renglones: readonly ExistenciaAlCierre[],
  filtro: { bodegaId: string | null; texto: string },
): ExistenciaAlCierre[] {
  const texto = filtro.texto.trim().toLowerCase();
  return renglones.filter(
    (renglon) => (!filtro.bodegaId || renglon.bodegaId === filtro.bodegaId) && (!texto || coincide(renglon, texto)),
  );
}

/** Por artículo, luego por bodega, y lo que viaja entre bodegas después de lo que está en ella. */
const porArticuloYBodega = (a: ExistenciaAlCierre, b: ExistenciaAlCierre): number =>
  porTexto(a.articuloNombre, b.articuloNombre) ||
  porTexto(a.bodegaNombre, b.bodegaNombre) ||
  Number(a.enTransitoInterno) - Number(b.enTransitoInterno);

/** Agrupa por tipo de inventario (orden alfabético del nombre del tipo), con el valor de cada grupo. */
export function agruparPorTipo(renglones: readonly ExistenciaAlCierre[]): GrupoDeExistencias[] {
  const grupos = new Map<TipoDeInventario, ExistenciaAlCierre[]>();
  for (const renglon of renglones) {
    grupos.set(renglon.tipoDeInventario, [...(grupos.get(renglon.tipoDeInventario) ?? []), renglon]);
  }
  return [...grupos.entries()]
    .map(([tipoDeInventario, delTipo]) => ({
      tipoDeInventario,
      etiqueta: ETIQUETAS_DE_TIPO[tipoDeInventario],
      renglones: [...delTipo].sort(porArticuloYBodega),
      valor: sumarDecimales(
        delTipo.map((renglon) => renglon.valor),
        2,
      ),
    }))
    .sort((a, b) => porTexto(a.etiqueta, b.etiqueta));
}

/** El valor de todos los renglones; `null` si el usuario no ve costos. */
export const valorDeLosRenglones = (renglones: readonly ExistenciaAlCierre[]): string | null =>
  sumarDecimales(
    renglones.map((renglon) => renglon.valor),
    2,
  );

/** Las bodegas que aparecen en la foto, ordenadas por nombre, para el selector. */
export function bodegasDeLaFoto(renglones: readonly ExistenciaAlCierre[]): { id: string; nombre: string }[] {
  const porId = new Map(renglones.map((renglon) => [renglon.bodegaId, renglon.bodegaNombre]));
  return [...porId.entries()].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => porTexto(a.nombre, b.nombre));
}
