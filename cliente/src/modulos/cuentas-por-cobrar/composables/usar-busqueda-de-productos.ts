import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import { categoriasDe, productoPorCodigo, productosDelMostrador } from './reglas-del-mostrador';

/**
 * Lo que se ve en la rejilla del mostrador: la búsqueda por nombre o código, la categoría elegida y la lectura de un
 * código de barras, que suma el producto al carrito de una vez.
 */
export function usarBusquedaDeProductos(
  productos: Ref<ProductoDelMostrador[]>,
  alElegir: (producto: ProductoDelMostrador) => boolean,
) {
  const avisos = usarAvisos();
  const texto = ref('');
  const categoria = ref<string | null>(null);
  const activos = computed(() => productos.value.filter((producto) => producto.activo));

  function leerCodigo(codigo: string): void {
    const producto = productoPorCodigo(productos.value, codigo);
    if (!producto) return avisos.error(`No hay un producto con el código ${codigo}. Búsquelo por nombre.`);
    if (alElegir(producto)) avisos.info(`Se sumó ${producto.nombre}.`);
  }

  return {
    texto,
    categoria,
    visibles: computed(() =>
      productosDelMostrador(productos.value, { texto: texto.value, categoria: categoria.value }),
    ),
    hayProductos: computed(() => activos.value.length > 0),
    categorias: computed(() => categoriasDe(activos.value)),
    leerCodigo,
  };
}
