import { computed, ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import {
  agregarAlCarrito,
  ponerCantidad,
  ponerDescuento,
  ponerLote,
  problemaDelCarrito,
  sumarCantidad,
  totalesDelCarrito,
  type DescuentoEnEdicion,
  type LineaDelCarrito,
} from './edicion-de-venta';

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
    agregar: (producto: ProductoDelMostrador) => {
      const precioEnCentavos = aCentavos(producto.precio) ?? 0;
      lineas.value = agregarAlCarrito(lineas.value, { id: producto.id, nombre: producto.nombre, precioEnCentavos });
    },
    sumar: (productoId: string, delta: number) => (lineas.value = sumarCantidad(lineas.value, productoId, delta)),
    cambiarCantidad: (productoId: string, cantidad: string) =>
      (lineas.value = ponerCantidad(lineas.value, productoId, cantidad)),
    descontar: (productoId: string, descuento: DescuentoEnEdicion | null) =>
      (lineas.value = ponerDescuento(lineas.value, productoId, descuento)),
    cambiarLote: (productoId: string, loteId: string | null) =>
      (lineas.value = ponerLote(lineas.value, productoId, loteId)),
    quitar: (productoId: string) => (lineas.value = lineas.value.filter((linea) => linea.productoId !== productoId)),
    vaciar: () => (lineas.value = []),
  };
}
