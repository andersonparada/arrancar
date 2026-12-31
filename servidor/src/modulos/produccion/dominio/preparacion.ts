import type { EleccionDeRenglon } from '../../core/contratos/produccion.contratos.js';
import { cantidadQueSale } from './cantidades.js';
import { aCantidad, deCantidad } from './decimales.js';
import { EleccionIncompleta, EleccionNoPermitida } from './errores-de-eleccion.js';
import type { ArticuloDeRenglon, Renglon, Version } from './receta.js';

/** Un ingrediente de lo preparado. Guarda lo elegido: lo pendiente sale igual aunque la receta cambie. */
export interface RenglonDePreparacion {
  renglonId: string;
  /** El nombre del ingrediente en la receta (o el del artículo, si se podía elegir otro). */
  nombre: string;
  articuloId: string;
  unidadId: string;
  cantidad: string;
  /** Cuántas porciones de la receta son, en toda la línea; nulo en lo anotado antes de poder elegir. */
  veces: string | null;
  /** «Sin cereza»: se anota lo que habría salido, pero no sale. */
  quitado: boolean;
}

/** Lo preparado para una línea vendida. */
export interface Preparacion {
  ventaId: string;
  lineaDeVentaId: string;
  versionId: string;
  cantidad: string;
  renglones: RenglonDePreparacion[];
}

/** Lo vendido de una línea: la cantidad va en la unidad base del producto, como el rendimiento. */
export interface PedidoDeIngredientes {
  producto: string;
  vendida: string;
  rendimiento: string;
  /** Sin la lista (nadie pudo preguntar, como al entregar un pedido viejo) se usan los principales. */
  elecciones?: readonly EleccionDeRenglon[] | undefined;
}

/** Lo que de un renglón pide una respuesta al vender. */
export const pideEleccion = ({ seEligeAlVender, articulos }: Renglon): boolean =>
  seEligeAlVender && articulos.length > 1;

export const tieneOpciones = (version: Version): boolean =>
  version.renglones.some((renglon) => pideEleccion(renglon) || renglon.sePuedeQuitar);

const porVez = (veces: number, cantidad: string): bigint => BigInt(veces) * aCantidad(cantidad);

/** Las porciones de un artículo (con 4 decimales) convertidas en la cantidad que sale, en la unidad de la receta. */
export function cantidadDePorciones(articulo: ArticuloDeRenglon, porciones: string, rendimiento: string): string {
  return cantidadQueSale({ ...articulo, veces: 1 }, { preparada: porciones, rendimiento });
}

interface Parte {
  articulo: ArticuloDeRenglon;
  porciones: bigint;
  quitado: boolean;
}

const principalDe = (renglon: Renglon): ArticuloDeRenglon => renglon.articulos.find((a) => a.principal)!;

/** El mismo artículo escrito dos veces es una sola parte: «Usar otro ingrediente» la cambia entera. */
function porArticulo(eleccion: EleccionDeRenglon | undefined): Map<string, bigint> {
  const porciones = new Map<string, bigint>();
  for (const { articuloId, veces } of eleccion?.articulos ?? []) {
    porciones.set(articuloId, (porciones.get(articuloId) ?? 0n) + aCantidad(veces));
  }
  return porciones;
}

/** Lo elegido, o el principal; todo debe estar en la receta y sumar lo que el renglón lleva. */
function elegidas(
  renglon: Renglon,
  pedido: PedidoDeIngredientes,
  { eleccion, quedan }: { eleccion: EleccionDeRenglon | undefined; quedan: bigint },
): Parte[] {
  const suyas = [...porArticulo(eleccion)].map(([articuloId, porciones]) => {
    const articulo = renglon.articulos.find((a) => a.articuloId === articuloId);
    if (!articulo || !pideEleccion(renglon)) throw new EleccionNoPermitida(pedido.producto);
    return { articulo, porciones, quitado: false };
  });
  const hayQuePreguntar = pideEleccion(renglon) && pedido.elecciones !== undefined;
  if (!hayQuePreguntar && suyas.length === 0) {
    return [{ articulo: principalDe(renglon), porciones: quedan, quitado: false }];
  }
  const suman = suyas.reduce((suma, parte) => suma + parte.porciones, 0n);
  if (suman !== quedan) throw new EleccionIncompleta(pedido.producto, renglon.nombre, legible(quedan));
  return suyas;
}

const legible = (porciones: bigint): string => deCantidad(porciones).replace(/\.?0+$/, '');

/** Las partes de un renglón: lo que sale y, si se quitó de algunas unidades, lo que no. */
function partesDe(renglon: Renglon, pedido: PedidoDeIngredientes): Parte[] {
  const eleccion = pedido.elecciones?.find((e) => e.renglonId === renglon.id);
  const sin = aCantidad(eleccion?.sin ?? '0');
  const vendida = aCantidad(pedido.vendida);
  if (sin > 0n && (!renglon.sePuedeQuitar || sin > vendida)) throw new EleccionNoPermitida(pedido.producto);
  const total = porVez(renglon.veces, pedido.vendida);
  const quitadas = BigInt(renglon.veces) * sin;
  const salen = elegidas(renglon, pedido, { eleccion, quedan: total - quitadas });
  if (quitadas === 0n) return salen;
  return [...salen, { articulo: principalDe(renglon), porciones: quitadas, quitado: true }];
}

/**
 * Lo que sale de cada ingrediente para lo vendido, en la unidad de la receta. Lo que redondea a cero no sale.
 * @throws EleccionIncompleta, EleccionNoPermitida.
 */
export function ingredientesPara(version: Version, pedido: PedidoDeIngredientes): RenglonDePreparacion[] {
  const conocidos = new Set(version.renglones.map((renglon) => renglon.id));
  if (pedido.elecciones?.some((e) => !conocidos.has(e.renglonId))) throw new EleccionNoPermitida(pedido.producto);
  return version.renglones.flatMap((renglon) =>
    partesDe(renglon, pedido).flatMap(({ articulo, porciones, quitado }) => {
      const veces = deCantidad(porciones);
      const cantidad = cantidadDePorciones(articulo, veces, pedido.rendimiento);
      if (aCantidad(cantidad) === 0n) return [];
      const { articuloId, unidadId } = articulo;
      return [{ renglonId: renglon.id!, nombre: renglon.nombre, articuloId, unidadId, cantidad, veces, quitado }];
    }),
  );
}
