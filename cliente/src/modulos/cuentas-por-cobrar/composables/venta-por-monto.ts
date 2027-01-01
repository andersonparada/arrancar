/**
 * Vender por monto en el mostrador («deme Q25 de queso»), sin Vue: qué se ofrece así, cómo entra al carrito y qué se
 * le enseña a quien vende antes de agregarlo.
 */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ExistenciasDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import { conCantidadDelMonto } from './cantidad-del-monto';
import { cantidadEnDiezmilesimas, totalDeLinea, type LineaDelCarrito } from './edicion-de-venta';
import { articuloDe, hayDe, type EstadoDeProducto } from './existencias-del-mostrador';
import { brutoParaCobrar, cantidadQueCompra, descuentoSobre } from './importes-del-carrito';
import { precioQueRige } from './precio-escrito';

/** Un producto que se vende por peso o volumen, con lo que la ventana del monto necesita. */
export interface OfertaPorMonto {
  productoId: string;
  nombre: string;
  precioEnCentavos: number;
  menuId?: string;
  unidad: string;
  /** Lo que hay en la bodega de la caja, en diezmilésimas. */
  disponible: number;
  /** Sin existencia suficiente la venta no sale. */
  bloquea: boolean;
}

/** `sumar` junta el monto con lo que la venta ya lleva del producto; `poner` lo cambia. */
export type ModoDelMonto = 'sumar' | 'poner';

interface DelDia {
  existencias: ExistenciasDelMostrador | null;
  estados: ReadonlyMap<string, EstadoDeProducto>;
  esPedido: boolean;
}

/**
 * El artículo de un producto que sale de bodega y se mide por peso o volumen; nulo si no. Con precio pactado no hay de
 * dónde sacar la cantidad.
 */
function articuloPorMonto(producto: ProductoDelMostrador, existencias: ExistenciasDelMostrador) {
  const { articuloId, descarga, precioAlVender } = producto;
  if (!articuloId || descarga !== 'existencia' || precioAlVender) return null;
  const articulo = articuloDe(existencias, articuloId);
  return articulo?.porPesoOVolumen ? articulo : null;
}

function ofertaDe(producto: ProductoDelMostrador, { existencias, esPedido }: DelDia): OfertaPorMonto | null {
  const { id, nombre, precio, menuId } = producto;
  const articulo = existencias && articuloPorMonto(producto, existencias);
  const precioEnCentavos = aCentavos(precio) ?? 0;
  if (!articulo || precioEnCentavos <= 0) return null;
  return {
    ...{ productoId: id, nombre, precioEnCentavos, unidad: articulo.unidad, ...(menuId ? { menuId } : {}) },
    disponible: Math.round(hayDe(existencias, articulo.articuloId) * 10_000),
    bloquea: existencias.sinExistencia === 'bloquear' && !esPedido,
  };
}

/** Lo que hoy se puede vender por monto, por producto. */
export function ofertasPorMonto(
  productos: readonly ProductoDelMostrador[],
  dia: DelDia,
): ReadonlyMap<string, OfertaPorMonto> {
  return new Map(
    productos.flatMap((producto) => {
      // Lo bloqueado se explica en su botón: no se ofrece por otra puerta.
      const oferta = dia.estados.get(producto.id)?.bloqueo ? null : ofertaDe(producto, dia);
      return oferta ? [[oferta.productoId, oferta] as const] : [];
    }),
  );
}

/** La línea como queda con el monto: nueva, sumada a la que había o cambiada. */
export function lineaConMonto(
  anterior: LineaDelCarrito | undefined,
  oferta: OfertaPorMonto,
  { monto, modo }: { monto: number; modo: ModoDelMonto },
): LineaDelCarrito {
  const { productoId, nombre, precioEnCentavos, menuId } = oferta;
  const base = anterior ?? { productoId, nombre, cantidad: '0', descuento: null, ...(menuId ? { menuId } : {}) };
  const yaLleva = modo === 'sumar' && anterior ? totalDeLinea(anterior) : 0;
  return conCantidadDelMonto({ ...base, precioEnCentavos, montoEnCentavos: yaLleva + monto });
}

/** Pone en el carrito el monto pedido; el producto sigue en un solo renglón. */
export function ponerMonto(
  lineas: readonly LineaDelCarrito[],
  oferta: OfertaPorMonto,
  pedido: { monto: number; modo: ModoDelMonto },
): LineaDelCarrito[] {
  const anterior = lineas.find((linea) => linea.productoId === oferta.productoId);
  const nueva = lineaConMonto(anterior, oferta, pedido);
  return anterior ? lineas.map((linea) => (linea === anterior ? nueva : linea)) : [...lineas, nueva];
}

/** Lo que se ve antes de agregar: la cantidad que saldrá, lo que se cobrará y si alcanza. */
export interface PrevisionDelMonto {
  cantidad: number;
  total: number;
  /** Lo que la venta ya llevaba de este producto y se suma. */
  antes: number;
  falta: boolean;
  /** El mayor monto que todavía se puede pedir con lo que hay, para proponerlo cuando no alcanza. */
  maximoPorPedir: number;
}

/**
 * El mayor total cuya cantidad no pasa de lo disponible. Precio por existencia no basta: al redondear al centavo puede
 * pedir una diezmilésima más de la que hay.
 */
function mayorTotalQueCabe(linea: LineaDelCarrito, disponible: number): number {
  const precio = precioQueRige(linea);
  const bruto = Number((BigInt(precio) * BigInt(Math.max(0, disponible))) / 10_000n);
  const noCabe = (total: number) => cantidadQueCompra(brutoParaCobrar(total, linea.descuento), precio) > disponible;
  let total = Math.max(0, bruto - descuentoSobre(bruto, linea.descuento));
  while (total > 0 && noCabe(total)) total -= 1;
  return total;
}

/** Nulo si el monto todavía no se entiende o no alcanza ni para una diezmilésima de la unidad. */
export function previsionDelMonto(
  texto: string,
  oferta: OfertaPorMonto,
  { anterior, modo }: { anterior: LineaDelCarrito | undefined; modo: ModoDelMonto },
): PrevisionDelMonto | null {
  const monto = aCentavos(texto);
  if (monto === null || monto <= 0) return null;
  const linea = lineaConMonto(anterior, oferta, { monto, modo });
  const cantidad = cantidadEnDiezmilesimas(linea.cantidad);
  if (cantidad === null) return null;
  const total = totalDeLinea(linea);
  return {
    ...{ cantidad, total, antes: total - monto },
    falta: cantidad > oferta.disponible,
    maximoPorPedir: Math.max(0, mayorTotalQueCabe(linea, oferta.disponible) - (total - monto)),
  };
}
