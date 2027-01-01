/**
 * El menú del día en el mostrador, sin Vue: qué precio lleva cada producto, qué se ve al elegir un menú y qué avisar del
 * cupo. El precio lo pone siempre el servidor; aquí solo se muestra y se dice de qué menú sale.
 */
import { conCantidadDelMonto } from './cantidad-del-monto';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { MenuDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import type { EstadoDeProducto } from './existencias-del-mostrador';

export interface OfertaDeMenu {
  menuId: string;
  precio: string;
  queda: number | null;
}

/** De cada producto que hoy está en un menú, su oferta: la del menú elegido y, si no, la del primero que lo tenga. */
export function ofertasDe(menus: readonly MenuDelMostrador[], elegido: string | null): Map<string, OfertaDeMenu> {
  const primeroElElegido = [...menus].sort((a, b) => Number(b.id === elegido) - Number(a.id === elegido));
  const ofertas = new Map<string, OfertaDeMenu>();
  for (const { id, renglones } of primeroElElegido) {
    for (const { productoId, precio, queda } of renglones) {
      if (!ofertas.has(productoId)) ofertas.set(productoId, { menuId: id, precio, queda });
    }
  }
  return ofertas;
}

/** Los productos con el precio y el menú de hoy; con un menú elegido, solo los de ese menú. */
export function productosDelMenu(
  productos: readonly ProductoDelMostrador[],
  menus: readonly MenuDelMostrador[],
  elegido: string | null,
): ProductoDelMostrador[] {
  const ofertas = ofertasDe(menus, elegido);
  const delElegido = menus.find((menu) => menu.id === elegido);
  const ofrecidos = delElegido ? new Set(delElegido.renglones.map((r) => r.productoId)) : null;
  return productos
    .filter((producto) => !ofrecidos || ofrecidos.has(producto.id))
    .map((producto) => {
      // El precio pactado no lo fija ningún menú.
      const oferta = producto.precioAlVender ? undefined : ofertas.get(producto.id);
      return oferta ? { ...producto, precio: oferta.precio, menuId: oferta.menuId } : producto;
    });
}

const textoDeCupo = (queda: number): string => (queda > 0 ? `quedan ${queda}` : 'cupo agotado');

/** Suma a la nota de cada producto de menú cuánto queda del cupo (agotarlo avisa, no bloquea). */
export function estadosConCupo(
  estados: ReadonlyMap<string, EstadoDeProducto>,
  ofertas: ReadonlyMap<string, OfertaDeMenu>,
): Map<string, EstadoDeProducto> {
  return new Map(
    [...estados].map(([productoId, estado]) => {
      const queda = ofertas.get(productoId)?.queda;
      if (queda === undefined || queda === null || estado.bloqueo) return [productoId, estado];
      const nota = [`Menú: ${textoDeCupo(queda)}`, estado.nota].filter(Boolean).join(' · ');
      return [productoId, { ...estado, nota, alerta: estado.alerta || queda <= 0 }];
    }),
  );
}

/** El aviso de las líneas que piden más de lo que queda del cupo. */
export function avisosDeCupo(
  lineas: readonly LineaDelCarrito[],
  menus: readonly MenuDelMostrador[],
): Record<string, string> {
  return Object.fromEntries(
    lineas.flatMap(({ productoId, menuId, cantidad }) => {
      const renglon = menus.find((m) => m.id === menuId)?.renglones.find((r) => r.productoId === productoId);
      const queda = renglon?.queda;
      if (queda === undefined || queda === null || Number(cantidad) <= queda) return [];
      return [[productoId, `Pasa del cupo del menú (${textoDeCupo(queda)}). Se puede vender.`]];
    }),
  );
}

/** Si la línea sigue en su menú y con el mismo precio. */
function sigueVigente(linea: LineaDelCarrito, menus: readonly MenuDelMostrador[]): boolean {
  const renglon = menus.find((m) => m.id === linea.menuId)?.renglones.find((r) => r.productoId === linea.productoId);
  return !!renglon && aCentavos(renglon.precio) === linea.precioEnCentavos;
}

const conPrecio = (linea: LineaDelCarrito, precio: string | undefined): LineaDelCarrito =>
  conCantidadDelMonto({ ...linea, precioEnCentavos: aCentavos(precio ?? '') ?? linea.precioEnCentavos });

/** La línea con el precio y el menú de hoy; si no está en ninguno, con el precio del producto. */
function alDia(
  linea: LineaDelCarrito,
  productos: readonly ProductoDelMostrador[],
  ofertas: ReadonlyMap<string, OfertaDeMenu>,
): LineaDelCarrito {
  const oferta = ofertas.get(linea.productoId);
  if (!linea.menuId && !oferta) return linea;
  const { menuId: _anterior, ...sinMenu } = linea;
  if (oferta) return conPrecio({ ...sinMenu, menuId: oferta.menuId }, oferta.precio);
  return conPrecio(sinMenu, productos.find((p) => p.id === linea.productoId)?.precio);
}

/**
 * Si el menú cambió (otra persona lo editó, ya no está), las líneas toman el precio y el menú vigentes. Devuelve la
 * misma lista si no cambia nada.
 */
export function lineasConElMenuVigente(
  lineas: LineaDelCarrito[],
  productos: readonly ProductoDelMostrador[],
  menus: readonly MenuDelMostrador[],
): LineaDelCarrito[] {
  const ofertas = ofertasDe(menus, null);
  const vigentes = lineas.map((linea) => (sigueVigente(linea, menus) ? linea : alDia(linea, productos, ofertas)));
  return vigentes.some((linea, i) => linea !== lineas[i]) ? vigentes : lineas;
}
