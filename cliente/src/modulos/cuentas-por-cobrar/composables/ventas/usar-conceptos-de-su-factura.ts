import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiSuFactura, type ConceptoInactivo, type ProductoPorElegir } from '../../servicios/su-factura.api';
import {
  conceptosPedidos,
  elegidosAlAbrir,
  faltaDeConceptos,
  faltaPorInactivos,
  type Elegidos,
} from './conceptos-de-su-factura';

const traer = (ventaId: string) =>
  apiSuFactura.conceptos(ventaId).catch((error: unknown) => {
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron traer los conceptos de ingreso.');
    return null;
  });

/** Lo que la venta no dice y hay que elegir, y lo que hay que reactivar, antes de guardar su factura. */
export function usarConceptosDeSuFactura(ventaId: () => string) {
  const productos = ref<ProductoPorElegir[]>([]);
  const inactivos = ref<ConceptoInactivo[]>([]);
  const elegidos = ref<Elegidos>({});
  const cargando = ref(false);

  /** Al volver a traerlos con la ventana abierta, lo elegido que siga sirviendo se queda. */
  async function cargar(): Promise<void> {
    cargando.value = true;
    productos.value = [];
    inactivos.value = [];
    const respuesta = await traer(ventaId());
    cargando.value = false;
    if (!respuesta) return;
    productos.value = respuesta.productos;
    inactivos.value = respuesta.inactivos;
    elegidos.value = elegidosAlAbrir(respuesta.productos, elegidos.value);
  }

  function abrir(): void {
    elegidos.value = {};
    void cargar();
  }

  const deTodo = () => faltaPorInactivos(inactivos.value) ?? faltaDeConceptos(productos.value, elegidos.value);
  const falta = computed(() => (cargando.value ? 'Un momento…' : deTodo()));
  const pedidos = () => conceptosPedidos(productos.value, elegidos.value);
  return { productos, inactivos, elegidos, falta, abrir, cargar, pedidos };
}
