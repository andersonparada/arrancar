import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCantidad, deCantidad, dividir } from '../../../dominio/decimales.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';

/** Cuántas unidades se miden para saber lo que pesa o rinde una, sin perder decimales. */
const MUESTRA = 10_000n;

export interface UnidadPedida {
  articuloId: string;
  unidadId: string;
}

/** Lo que mide una unidad de cada pedido: en la unidad base del artículo y en libras (nulo si no se pesa). */
export async function medidaDeUnaUnidad(
  inventario: InventarioParaOrdenes,
  operador: Operador,
  pedidos: readonly UnidadPedida[],
): Promise<{ enBase: bigint; libras: string | null }[]> {
  if (!pedidos.length) return [];
  const renglones = pedidos.map((pedido) => ({ ...pedido, cantidad: MUESTRA.toString() }));
  const medidos = await inventario.medir(operador, renglones, true);
  return medidos.map(({ cantidadBase, masaEnLibras }) => ({
    // En diezmilésimas de la base por cada diez mil unidades: es la medida de una, con ocho decimales.
    enBase: aCantidad(cantidadBase),
    libras: masaEnLibras === null ? null : String(Number(masaEnLibras) / Number(MUESTRA)),
  }));
}

/** La existencia (en unidad base) en la unidad de la receta. */
export const enUnidadDe = (existencia: string, enBasePorMuestra: bigint): string =>
  deCantidad(dividir(aCantidad(existencia) * MUESTRA * 10_000n, enBasePorMuestra));

/**
 * Lo que entró y lo que salió de un lote de varios productos, en libras; nulo si la materia prima o algún producto no
 * se pesa, o si no salió nada.
 */
export async function pesosDeLaFicha(
  inventario: InventarioParaOrdenes,
  operador: Operador,
  orden: OrdenDto,
): Promise<{ entraron: string; salieron: string } | null> {
  if (orden.rinde !== 'varios' || !orden.productos.length) return null;
  const usados = orden.consumos.filter((consumo) => aCantidad(consumo.cantidadUsada) > 0n);
  const pedidos = [
    ...usados.map((c) => ({ articuloId: c.articuloId, unidadId: c.unidadId, cantidad: c.cantidadUsada })),
    ...orden.productos.map((p) => ({ articuloId: p.articuloId, unidadId: null, cantidad: p.cantidadEnBase })),
  ];
  const libras = (await inventario.medir(operador, pedidos, true)).map((medido) => medido.masaEnLibras);
  const entradas = libras.slice(0, usados.length);
  const salidas = libras.slice(usados.length);
  const materia = entradas.filter((_, i) => usados[i]!.esBase);
  if (!materia.length || materia.includes(null) || salidas.includes(null)) return null;
  const sumar = (valores: (string | null)[]) =>
    deCantidad(valores.reduce((suma, valor) => suma + aCantidad(valor ?? '0'), 0n));
  return { entraron: sumar(entradas), salieron: sumar(salidas) };
}
