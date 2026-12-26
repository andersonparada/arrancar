import { computed, ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import {
  agregarAlCarrito,
  ponerCantidad,
  ponerDescuento,
  ponerLotes,
  problemaDelCarrito,
  sumarCantidad,
  totalesDelCarrito,
  type DescuentoEnEdicion,
  type LineaDelCarrito,
} from './edicion-de-venta';
import type { CambioDeLotes } from './lotes-de-la-linea';

/** El carrito de la venta en curso: lo que se toca, sus totales y qué corregir antes de cobrar. */
export function usarCarrito() {
  const lineas = ref<LineaDelCarrito[]>([]);
  const totales = computed(() => totalesDelCarrito(lineas.value));
  const problema = computed(() => problemaDelCarrito(lineas.value));
  const unidades = computed(() => lineas.value.length);

  return {
    lineas,
    totales,
    problema,
    unidades,
    agregar: ({ id, nombre, precio, menuId }: ProductoDelMostrador) =>
      (lineas.value = agregarAlCarrito(lineas.value, { id, nombre, menuId, precioEnCentavos: aCentavos(precio) ?? 0 })),
    sumar: (productoId: string, delta: number) => (lineas.value = sumarCantidad(lineas.value, productoId, delta)),
    cambiarCantidad: (productoId: string, cantidad: string) =>
      (lineas.value = ponerCantidad(lineas.value, productoId, cantidad)),
    descontar: (productoId: string, descuento: DescuentoEnEdicion | null) =>
      (lineas.value = ponerDescuento(lineas.value, productoId, descuento)),
    cambiarLotes: (productoId: string, parte: string, cambio: CambioDeLotes) =>
      (lineas.value = ponerLotes(lineas.value, productoId, { parte, cambio })),
    quitar: (productoId: string) => (lineas.value = lineas.value.filter((linea) => linea.productoId !== productoId)),
    vaciar: () => (lineas.value = []),
  };
}
