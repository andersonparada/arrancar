import { computed, ref, type Ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import {
  agregarAlCarrito,
  ponerCantidad,
  ponerDescuento,
  ponerLotes,
  ponerPrecio,
  problemaDelCarrito,
  sumarCantidad,
  totalesDelCarrito,
  type DescuentoEnEdicion,
  type LineaDelCarrito,
  type ProductoParaAgregar,
} from './edicion-de-venta';
import type { CambioDeLotes } from './lotes-de-la-linea';
import type { Preparado } from './opciones-de-venta';
import { ponerMonto, type ModoDelMonto, type OfertaPorMonto } from './venta-por-monto';
import type { Preguntar } from './usar-pregunta-de-opciones';

/** El producto como entra al carrito: con su precio normal y, si es combo, sin poder cambiarlo. */
const paraElCarrito = ({ id, nombre, precio, menuId, tipo, precioAlVender }: ProductoDelMostrador) => ({
  ...(precioAlVender ? { pactado: true as const } : {}),
  ...{ id, nombre, menuId, precioEnCentavos: aCentavos(precio) ?? 0 },
  ...(tipo === 'combo' ? { esCombo: true as const } : {}),
});

/** Sumar una unidad; si el producto pregunta algo, se agrega cuando se contesta. */
function sumadorDe(lineas: Ref<LineaDelCarrito[]>, preguntar?: Preguntar) {
  const poner = (producto: ProductoParaAgregar) => (lineas.value = agregarAlCarrito(lineas.value, producto));
  const preguntado = (producto: ProductoParaAgregar, anterior?: Preparado) =>
    preguntar?.(producto.id, { anterior, alConfirmar: (preparado) => poner({ ...producto, preparado }) }) ?? false;

  return {
    agregar(producto: ProductoDelMostrador): void {
      const nuevo = paraElCarrito(producto);
      const anterior = lineas.value.find((linea) => linea.productoId === nuevo.id)?.preparados?.at(-1);
      if (!preguntado(nuevo, anterior)) poner(nuevo);
    },
    sumar(productoId: string, delta: number): void {
      const linea = lineas.value.find((l) => l.productoId === productoId);
      if (delta > 0 && linea?.preparados) {
        const { nombre, precioEnCentavos } = linea;
        const producto = { id: productoId, nombre, precioEnCentavos };
        // Si el catálogo se recargó y ya no pregunta nada, se suma sin preguntar.
        if (!preguntado(producto, linea.preparados.at(-1))) poner(producto);
      } else lineas.value = sumarCantidad(lineas.value, productoId, delta);
    },
  };
}

/** El carrito de la venta en curso: lo que se toca, sus totales y qué corregir antes de cobrar. */
export function usarCarrito(preguntar?: Preguntar) {
  const lineas = ref<LineaDelCarrito[]>([]);
  const totales = computed(() => totalesDelCarrito(lineas.value));
  const problema = computed(() => problemaDelCarrito(lineas.value));
  const unidades = computed(() => lineas.value.length);

  return {
    lineas,
    totales,
    problema,
    unidades,
    ...sumadorDe(lineas, preguntar),
    porMonto: (oferta: OfertaPorMonto, monto: number, modo: ModoDelMonto) =>
      (lineas.value = ponerMonto(lineas.value, oferta, { monto, modo })),
    cambiarPrecio: (productoId: string, precio: string) =>
      (lineas.value = ponerPrecio(lineas.value, productoId, precio)),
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
