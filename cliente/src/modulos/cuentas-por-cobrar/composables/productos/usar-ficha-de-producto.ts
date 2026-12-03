import { useRouter } from 'vue-router';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarEliminacionDeProducto } from './usar-eliminacion-de-producto';
import { apiProductos, type Producto } from '../../servicios/productos.api';

/** La ficha del producto: sus datos y lo que puede hacer con el producto quien lo gestiona. */
export function usarFichaDeProducto(productoId: string) {
  const router = useRouter();
  const {
    datos: registro,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiProductos.obtener(productoId), null as Producto | null, 'No se pudo cargar el producto.');
  const editar = () => router.push({ name: 'cuentas-por-cobrar.productos.editar', params: { productoId } });

  const { eliminar } = usarEliminacionDeProducto(async () => {
    await router.push({ name: 'cuentas-por-cobrar.productos' });
  });

  return { registro, cargando, fallo, cargar, editar, eliminar };
}
