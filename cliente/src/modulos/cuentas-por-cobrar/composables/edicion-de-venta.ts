/**
 * Lógica pura del carrito del mostrador: importes, descuentos y total, en enteros (centavos y diezmilésimas) igual que
 * el servidor. Es una estimación para mostrar y para pedir el pago; el servidor vuelve a calcular todo con sus precios
 * (S-09) y es quien decide si la venta cumple las reglas.
 */
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { TipoDeDescuento } from '../servicios/ventas.api';
import { precioDistinto, precioPorRevisar, precioQueRige, type PrecioDeLaLinea } from './precio-escrito';
import { cambiarEleccion, type CambioDeLotes, type EleccionDeLotes } from './lotes-de-la-linea';

export interface DescuentoEnEdicion {
  tipo: TipoDeDescuento;
  valor: string;
}

export interface LineaDelCarrito extends PrecioDeLaLinea {
  productoId: string;
  nombre: string;
  /** Texto con hasta 4 decimales, tal como se manda al servidor. */
  cantidad: string;
  descuento: DescuentoEnEdicion | null;
  /** De qué lotes sale, si lleva: una elección por producto (el de la línea o los de su combo). */
  lotes?: EleccionDeLotes[];
}

export interface ProductoParaAgregar {
  id: string;
  nombre: string;
  precioEnCentavos: number;
  menuId?: string;
  esCombo?: true;
  pactado?: true;
}

const FORMATO_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;
const FORMATO_DE_PORCENTAJE = /^\d{1,3}(\.\d{1,2})?$/;

/** La cantidad escrita en diezmilésimas, o `null` si no es un número positivo con hasta 4 decimales. */
export function cantidadEnDiezmilesimas(texto: string): number | null {
  const limpio = sinMiles(texto).trim();
  if (!FORMATO_DE_CANTIDAD.test(limpio)) return null;
  const [enteros = '0', decimales = ''] = limpio.split('.');
  const valor = Number(enteros) * 10_000 + Number(decimales.padEnd(4, '0'));
  return valor > 0 ? valor : null;
}

/** Diezmilésimas como texto con los decimales que hagan falta (`15000` es `"1.5"`). */
export function cantidadComoTexto(diezmilesimas: number): string {
  const enteros = Math.trunc(diezmilesimas / 10_000);
  const decimales = String(diezmilesimas % 10_000)
    .padStart(4, '0')
    .replace(/0+$/, '');
  return decimales ? `${enteros}.${decimales}` : String(enteros);
}

/** `precio × cantidad` en centavos, con el medio centavo hacia arriba y sin punto flotante. */
export function importeBruto(precioEnCentavos: number, cantidadEnDiez: number): number {
  return Number((BigInt(precioEnCentavos) * BigInt(cantidadEnDiez) + 5000n) / 10_000n);
}

function porcentajeEnCentesimas(texto: string): number | null {
  const limpio = sinMiles(texto).trim();
  if (!FORMATO_DE_PORCENTAJE.test(limpio)) return null;
  const [enteros = '0', decimales = ''] = limpio.split('.');
  const centesimas = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  return centesimas <= 10_000 ? centesimas : null;
}

/** Lo que vale la línea antes de descuentos; cero si la cantidad no es válida todavía. */
export function brutoDeLinea(linea: LineaDelCarrito): number {
  const cantidad = cantidadEnDiezmilesimas(linea.cantidad);
  return cantidad === null ? 0 : importeBruto(precioQueRige(linea), cantidad);
}

/** Lo que la línea deja de cobrar por un precio escrito más bajo; se autoriza como un descuento. */
export function rebajaDeLinea(linea: LineaDelCarrito): number {
  const cantidad = cantidadEnDiezmilesimas(linea.cantidad);
  if (cantidad === null || precioDistinto(linea) === null) return 0;
  // Sin precio de comparación no hay con qué comparar: se autoriza por todo lo que se cobra.
  if (linea.precioEnCentavos === 0) return brutoDeLinea(linea);
  return Math.max(0, importeBruto(linea.precioEnCentavos, cantidad) - brutoDeLinea(linea));
}

/** El descuento de la línea en centavos; cero si no lo hay o lo escrito no es válido. */
export function descuentoDeLinea(linea: LineaDelCarrito): number {
  const { descuento } = linea;
  if (!descuento) return 0;
  const bruto = brutoDeLinea(linea);
  if (descuento.tipo === 'monto') return aCentavos(descuento.valor) ?? 0;
  const centesimas = porcentajeEnCentesimas(descuento.valor);
  if (centesimas === null) return 0;
  return Number((BigInt(bruto) * BigInt(centesimas) + 5000n) / 10_000n);
}

export const totalDeLinea = (linea: LineaDelCarrito): number => brutoDeLinea(linea) - descuentoDeLinea(linea);

export interface TotalesDelCarrito {
  subtotal: number;
  descuento: number;
  total: number;
  /** Lo rebajado con precios escritos; solo si algo se rebajó. */
  rebaja?: number;
  /** Alguna cantidad o descuento no se entiende: no hay total que mostrar. */
  porRevisar?: true;
}

/** La cantidad o el descuento de la línea no se pueden leer tal como están. */
export function lineaPorRevisar(linea: LineaDelCarrito): boolean {
  const { cantidad, descuento } = linea;
  if (cantidadEnDiezmilesimas(cantidad) === null || precioPorRevisar(linea)) return true;
  if (!descuento) return false;
  return (descuento.tipo === 'monto' ? aCentavos(descuento.valor) : porcentajeEnCentesimas(descuento.valor)) === null;
}

export function totalesDelCarrito(lineas: readonly LineaDelCarrito[]): TotalesDelCarrito {
  const subtotal = lineas.reduce((suma, linea) => suma + brutoDeLinea(linea), 0);
  const descuento = lineas.reduce((suma, linea) => suma + descuentoDeLinea(linea), 0);
  const rebaja = lineas.reduce((suma, linea) => suma + rebajaDeLinea(linea), 0);
  const totales: TotalesDelCarrito = { subtotal, descuento, total: subtotal - descuento };
  if (rebaja > 0) totales.rebaja = rebaja;
  return lineas.some(lineaPorRevisar) ? { ...totales, porRevisar: true } : totales;
}

/** Suma uno a la cantidad del producto, o lo agrega con cantidad 1. */
export function agregarAlCarrito(lineas: readonly LineaDelCarrito[], producto: ProductoParaAgregar): LineaDelCarrito[] {
  if (lineas.some((linea) => linea.productoId === producto.id)) return sumarCantidad(lineas, producto.id, 1);
  const nueva = {
    productoId: producto.id,
    nombre: producto.nombre,
    precioEnCentavos: producto.precioEnCentavos,
    cantidad: '1',
    descuento: null,
    ...(producto.menuId ? { menuId: producto.menuId } : {}),
    ...(producto.esCombo ? { esCombo: producto.esCombo } : {}),
    ...(producto.pactado ? { pactado: producto.pactado } : {}),
  };
  return [...lineas, nueva];
}

/** Cambia la cantidad en `delta` unidades; al llegar a cero o menos, la línea sale del carrito. */
export function sumarCantidad(
  lineas: readonly LineaDelCarrito[],
  productoId: string,
  delta: number,
): LineaDelCarrito[] {
  return lineas.flatMap((linea) => {
    if (linea.productoId !== productoId) return [linea];
    const leida = cantidadEnDiezmilesimas(linea.cantidad);
    // Lo mal escrito no se reemplaza (ni se quita el renglón) con un toque: se corrige en su casilla.
    if (leida === null && linea.cantidad.trim() !== '' && Number(sinMiles(linea.cantidad)) !== 0) return [linea];
    const actual = leida ?? 0;
    const nueva = actual + delta * 10_000;
    return nueva > 0 ? [{ ...linea, cantidad: cantidadComoTexto(nueva) }] : [];
  });
}

export function ponerCantidad(
  lineas: readonly LineaDelCarrito[],
  productoId: string,
  cantidad: string,
): LineaDelCarrito[] {
  return lineas.map((linea) => (linea.productoId === productoId ? { ...linea, cantidad } : linea));
}

export function ponerPrecio(
  lineas: readonly LineaDelCarrito[],
  productoId: string,
  precioEscrito: string,
): LineaDelCarrito[] {
  return lineas.map((linea) => (linea.productoId === productoId ? { ...linea, precioEscrito } : linea));
}

export function ponerDescuento(
  lineas: readonly LineaDelCarrito[],
  productoId: string,
  descuento: DescuentoEnEdicion | null,
): LineaDelCarrito[] {
  return lineas.map((linea) => (linea.productoId === productoId ? { ...linea, descuento } : linea));
}

/** Lo que la persona toca en los lotes de una parte de la línea. */
export function cambiarLotesDeLinea(
  elecciones: readonly EleccionDeLotes[],
  productoId: string,
  cambio: CambioDeLotes,
): EleccionDeLotes[] {
  return elecciones.map((eleccion) =>
    eleccion.productoId === productoId ? cambiarEleccion(eleccion, cambio) : eleccion,
  );
}

export function ponerLotes(
  lineas: readonly LineaDelCarrito[],
  productoId: string,
  { parte, cambio }: { parte: string; cambio: CambioDeLotes },
): LineaDelCarrito[] {
  return lineas.map((linea) =>
    linea.productoId === productoId
      ? { ...linea, lotes: cambiarLotesDeLinea(linea.lotes ?? [], parte, cambio) }
      : linea,
  );
}

/** Qué corregir antes de cobrar, en palabras del operador; `null` si el carrito está bien. */
export function problemaDelCarrito(lineas: readonly LineaDelCarrito[]): string | null {
  if (lineas.length === 0) return 'Toque un producto para empezar la venta.';
  for (const linea of lineas) {
    if (cantidadEnDiezmilesimas(linea.cantidad) === null) {
      return `La cantidad de «${linea.nombre}» debe ser un número mayor que cero, con hasta 4 decimales.`;
    }
    if (precioPorRevisar(linea)) return problemaDelPrecio(linea);
    const problema = problemaDelDescuento(linea);
    if (problema) return problema;
  }
  return null;
}

const problemaDelPrecio = ({ nombre, pactado, precioEscrito }: LineaDelCarrito): string =>
  pactado && !precioEscrito?.trim()
    ? `Escriba el precio que pactaron por ${nombre}.`
    : `Escriba un precio mayor que cero para «${nombre}».`;

function problemaDelDescuento(linea: LineaDelCarrito): string | null {
  if (!linea.descuento) return null;
  const { tipo, valor } = linea.descuento;
  if (precioDistinto(linea) !== null) {
    return `«${linea.nombre}» lleva precio escrito o descuento, no ambos: quite uno.`;
  }
  const valido = tipo === 'monto' ? aCentavos(valor) !== null : porcentajeEnCentesimas(valor) !== null;
  if (!valido) return `El descuento de «${linea.nombre}» no es válido.`;
  if (descuentoDeLinea(linea) >= brutoDeLinea(linea)) {
    return `El descuento de «${linea.nombre}» no puede dejar la línea sin total: una cortesía no es un descuento.`;
  }
  return null;
}

/** El total a la vista: con una cifra mal escrita no se calcula. */
export const textoDelTotal = (
  { total, porRevisar }: TotalesDelCarrito,
  enMonto: (centavos: number) => string,
): string => (porRevisar ? 'Hay cifras por revisar' : enMonto(total));

/** La barra del celular cuenta renglones, no unidades: por eso dice «productos». */
export const productosEnLaVenta = (renglones: number): string =>
  `${renglones} ${renglones === 1 ? 'producto' : 'productos'} en la venta`;
