import { cantidadQueSale } from './cantidades.js';
import { aCantidad } from './decimales.js';
import type { Version } from './receta.js';

/** Un ingrediente de lo preparado. Guarda lo elegido: lo pendiente sale igual aunque la receta cambie. */
export interface RenglonDePreparacion {
  renglonId: string;
  /** El nombre del ingrediente en la receta. */
  nombre: string;
  articuloId: string;
  unidadId: string;
  cantidad: string;
}

/** Lo preparado para una línea vendida. */
export interface Preparacion {
  ventaId: string;
  lineaDeVentaId: string;
  versionId: string;
  cantidad: string;
  renglones: RenglonDePreparacion[];
}

/**
 * Lo que sale de cada ingrediente (su artículo principal) para lo vendido, en la unidad de la receta. `rendimiento` va en
 * la unidad base del producto, como lo vendido. Lo que redondea a cero no sale.
 */
export function ingredientesPara(version: Version, vendida: string, rendimiento: string): RenglonDePreparacion[] {
  return version.renglones.flatMap((renglon) => {
    const principal = renglon.articulos.find((articulo) => articulo.principal)!;
    const { articuloId, unidadId } = principal;
    const cantidad = cantidadQueSale({ ...principal, veces: renglon.veces }, { preparada: vendida, rendimiento });
    if (aCantidad(cantidad) === 0n) return [];
    return [{ renglonId: renglon.id!, nombre: renglon.nombre, articuloId, unidadId, cantidad }];
  });
}
