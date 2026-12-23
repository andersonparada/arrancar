import { computed, ref, watch, type Ref } from 'vue';
import { apiMostrador, type MenuDelMostrador, type ProductoDelMostrador } from '../servicios/mostrador.api';
import { lineasConElMenuVigente, ofertasDe, productosDelMenu } from './menu-del-mostrador';
import { porNombre } from './reglas-del-mostrador';
import type { usarCarrito } from './usar-carrito';

/** Los menús de hoy. Se vuelven a pedir después de cada venta, porque el cupo que queda cambia. */
function usarLecturaDelMenu() {
  const menus = ref<MenuDelMostrador[]>([]);
  const fallo = ref(false);

  async function recargar(): Promise<void> {
    try {
      menus.value = porNombre(await apiMostrador.menu());
      fallo.value = false;
    } catch {
      fallo.value = true;
    }
  }

  void recargar();
  return { menus, fallo, recargar };
}

/**
 * El menú del día en el mostrador: el que se está mirando, los productos con su precio de hoy y las líneas de la venta
 * al día con él.
 */
export function usarMenuDelMostrador(productos: Ref<ProductoDelMostrador[]>, carrito: ReturnType<typeof usarCarrito>) {
  const { menus, fallo, recargar } = usarLecturaDelMenu();
  const elegido = ref<string | null>(null);

  watch(menus, (nuevos) => {
    if (!nuevos.some((menu) => menu.id === elegido.value)) elegido.value = null;
    carrito.lineas.value = lineasConElMenuVigente(carrito.lineas.value, productos.value, nuevos);
  });

  return {
    menus,
    fallo,
    recargar,
    elegido,
    ofertas: computed(() => ofertasDe(menus.value, elegido.value)),
    /** Todo el catálogo con el precio de hoy (para calcular existencias y sumar). */
    productos: computed(() => productosDelMenu(productos.value, menus.value, null)),
    /** Lo que se ve: con un menú elegido, solo sus productos y sus precios. */
    visibles: (lista: ProductoDelMostrador[]) => productosDelMenu(lista, menus.value, elegido.value),
  };
}
