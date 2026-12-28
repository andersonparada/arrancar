import { ref, watch, type Ref } from 'vue';

/**
 * Si la ventana de cobro está abierta. Se cierra sola cuando la venta quedó registrada y cuando resulta que ya estaba
 * guardada: ese aviso («Ver la venta», «Es otra venta») va en la pantalla, detrás de la ventana.
 */
export function usarVentanaDeCobro(venta: Ref<unknown>, yaGuardada: Ref<unknown>): Ref<boolean> {
  const abierta = ref(false);
  watch([venta, yaGuardada], ([registrada, guardada]) => {
    if (registrada || guardada) abierta.value = false;
  });
  return abierta;
}
