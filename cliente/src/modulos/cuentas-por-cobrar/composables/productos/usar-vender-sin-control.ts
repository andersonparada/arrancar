import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiProductos, type Producto } from '../../servicios/productos.api';
import { controlaExistencias } from '../control-de-existencias';
import { bienesPorVincular, productosQueDescargan } from './cambio-de-existencia';

/** Lo que la lista de productos avisa sobre existencias y la acción en lote «Vender sin control de existencia». */
export function usarVenderSinControl(productos: Ref<Producto[]>, recargar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const sesion = usarSesion();
  const controla = computed(() => controlaExistencias(sesion));
  const abierta = ref(false);
  const afectados = computed(() => (controla.value ? [] : productosQueDescargan(productos.value)));
  const porVincular = computed(() => (controla.value ? bienesPorVincular(productos.value) : []));

  async function cambiar(productoIds: string[]): Promise<void> {
    const hecho = await enviar(async () => {
      await apiProductos.venderSinControl(productoIds);
      avisos.exito(productoIds.length === 1 ? 'Producto cambiado.' : `${productoIds.length} productos cambiados.`);
    });
    if (!hecho) return;
    abierta.value = false;
    await recargar();
  }

  return { abierta, afectados, porVincular, enviando, cambiar };
}
