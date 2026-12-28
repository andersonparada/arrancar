/** Los productos que cambian de «qué descargan» al encender o apagar el control de existencias (§24.2). */
import type { Producto } from '../../servicios/productos.api';

/** El máximo que el servidor cambia de una vez. */
export const MAXIMO_POR_CAMBIO = 500;

const activosPorNombre = (productos: readonly Producto[], sirve: (producto: Producto) => boolean) =>
  productos
    .filter((producto) => producto.activo && sirve(producto))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Con el control apagado no se ofrecen: descargan existencia. */
export const productosQueDescargan = (productos: readonly Producto[]) =>
  activosPorNombre(productos, (producto) => producto.tipo === 'articulo' || producto.tipo === 'platillo');

/** Con el control encendido no se venden hasta vincularlos a un artículo. */
export const bienesPorVincular = (productos: readonly Producto[]) =>
  activosPorNombre(productos, (producto) => producto.tipo === 'bien_sin_existencia' && !producto.fueraDeBodega);

/** Lo que se le dice al operador antes de confirmar; si no puede, por qué. */
export function resumenDeVenderSinControl(elegidos: number): string {
  if (elegidos === 0) return 'Elija al menos un producto.';
  if (elegidos > MAXIMO_POR_CAMBIO) return `Elija como máximo ${MAXIMO_POR_CAMBIO} productos a la vez.`;
  const cuales = elegidos === 1 ? '1 producto pasará' : `${elegidos} productos pasarán`;
  return `${cuales} a «Bien sin control de existencia»: se venderán sin descontar de la bodega. Las ventas pasadas no cambian.`;
}
