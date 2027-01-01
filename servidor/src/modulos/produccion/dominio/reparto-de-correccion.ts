import { CorreccionMalEscrita } from './errores-de-correccion.js';
import { dividir } from './decimales.js';
import { valorDeReparto } from './precio-de-reparto.js';
import { repartirCostoDelLote } from './reparto-del-lote.js';
import type { ClaseDeProducto } from './productos.js';

/** Un producto del lote con lo vigente y lo que de verdad salió. Cantidades en diezmilésimas de la unidad base. */
export interface ProductoPorCorregir {
  articuloId: string;
  nombre: string;
  clase: ClaseDeProducto;
  /** Millonésimas por unidad base; nulo con un solo producto. */
  precio: bigint | null;
  /** Centavos. */
  valor: number | null;
  costo: number;
  base: bigint;
  baseNueva: bigint;
}

export interface ProductoCorregido extends ProductoPorCorregir {
  valorNuevo: number | null;
  costoNuevo: number;
  /** Lo que de verdad entró menos lo anotado. */
  diferencia: bigint;
  /** El costo fijo de esa cantidad, con su signo. */
  costoDeLaCantidad: number;
  /** Lo que se suma al valor de la entrada; con los costos de cantidad, la suma de todo es cero. */
  parte: number;
}

const valorNuevoDe = ({ precio, baseNueva, valor }: ProductoPorCorregir): number | null =>
  precio === null ? valor : Number(valorDeReparto(baseNueva, precio));

function costosNuevos(productos: readonly ProductoPorCorregir[], valores: (number | null)[]): number[] {
  const total = productos.reduce((suma, p) => suma + p.costo, 0);
  if (productos.length === 1) return [total];
  return repartirCostoDelLote(
    total,
    productos.map((p, i) => ({ ...p, valorDeReparto: valores[i] ?? 0 })),
  );
}

function corregido(producto: ProductoPorCorregir, valorNuevo: number | null, costoNuevo: number): ProductoCorregido {
  const diferencia = producto.baseNueva - producto.base;
  const magnitud = diferencia < 0n ? -diferencia : diferencia;
  const costo = Number(dividir(magnitud * BigInt(costoNuevo), producto.baseNueva));
  const costoDeLaCantidad = diferencia < 0n ? -costo : costo;
  const parte = costoNuevo - producto.costo - costoDeLaCantidad;
  return { ...producto, valorNuevo, costoNuevo, diferencia, costoDeLaCantidad, parte };
}

/**
 * Reparte el **mismo** costo total del lote con los pesos correctos y el precio ya guardado (D2 §4).
 * @throws CorreccionMalEscrita si no cambia ningún peso.
 */
export function repartirCorreccion(productos: readonly ProductoPorCorregir[]): ProductoCorregido[] {
  if (productos.every((p) => p.base === p.baseNueva)) {
    throw new CorreccionMalEscrita('Ningún peso es distinto de lo anotado.');
  }
  const valores = productos.map(valorNuevoDe);
  const costos = costosNuevos(productos, valores);
  return productos.map((producto, i) => corregido(producto, valores[i]!, costos[i]!));
}
