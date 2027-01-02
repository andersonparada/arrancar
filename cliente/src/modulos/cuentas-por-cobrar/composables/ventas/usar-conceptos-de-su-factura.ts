import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiSuFactura, type ProductoPorElegir } from '../../servicios/su-factura.api';
import { conceptosPedidos, elegidosAlAbrir, faltaDeConceptos, type Elegidos } from './conceptos-de-su-factura';

/** Lo que la venta no dice y hay que elegir antes de guardar su factura. */
export function usarConceptosDeSuFactura(ventaId: () => string) {
  const productos = ref<ProductoPorElegir[]>([]);
  const elegidos = ref<Elegidos>({});
  const cargando = ref(false);

  async function cargar(): Promise<void> {
    cargando.value = true;
    productos.value = [];
    try {
      const respuesta = await apiSuFactura.conceptos(ventaId());
      productos.value = respuesta.productos;
      elegidos.value = elegidosAlAbrir(respuesta.productos);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron traer los conceptos de ingreso.');
    } finally {
      cargando.value = false;
    }
  }

  const falta = computed(() => (cargando.value ? 'Un momento…' : faltaDeConceptos(productos.value, elegidos.value)));
  const pedidos = () => conceptosPedidos(productos.value, elegidos.value);

  return { productos, elegidos, falta, cargar, pedidos };
}
