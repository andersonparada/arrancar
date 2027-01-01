/** Las cantidades del carrito y cómo suben y bajan, sin Vue: en diezmilésimas, igual que el servidor. */
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { LineaDelCarrito, ProductoParaAgregar } from './edicion-de-venta';
import type { Preparado } from './opciones-de-venta';

const FORMATO_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;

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

const lineaNueva = (producto: ProductoParaAgregar): LineaDelCarrito => ({
  productoId: producto.id,
  nombre: producto.nombre,
  precioEnCentavos: producto.precioEnCentavos,
  cantidad: '1',
  descuento: null,
  ...(producto.menuId ? { menuId: producto.menuId } : {}),
  ...(producto.esCombo ? { esCombo: producto.esCombo } : {}),
  ...(producto.pactado ? { pactado: producto.pactado } : {}),
  ...(producto.preparado ? { preparados: [producto.preparado] } : {}),
});

/** Suma uno a la cantidad del producto, o lo agrega con cantidad 1. */
export function agregarAlCarrito(lineas: readonly LineaDelCarrito[], producto: ProductoParaAgregar): LineaDelCarrito[] {
  if (!lineas.some((linea) => linea.productoId === producto.id)) return [...lineas, lineaNueva(producto)];
  return conPreparado(sumarCantidad(lineas, producto.id, 1), producto.id, producto.preparado);
}

const conPreparado = (lineas: LineaDelCarrito[], productoId: string, preparado?: Preparado): LineaDelCarrito[] =>
  preparado
    ? lineas.map((linea) =>
        linea.productoId === productoId ? { ...linea, preparados: [...(linea.preparados ?? []), preparado] } : linea,
      )
    : lineas;

/** Al quitar unidades se quita lo elegido de las últimas. */
function preparadosQueQuedan({ preparados }: LineaDelCarrito, delta: number): Partial<LineaDelCarrito> {
  return preparados && delta < 0 ? { preparados: preparados.slice(0, delta) } : {};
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
    if (nueva <= 0) return [];
    const { montoEnCentavos: _monto, ...sinMonto } = linea;
    return [{ ...sinMonto, cantidad: cantidadComoTexto(nueva), ...preparadosQueQuedan(linea, delta) }];
  });
}
