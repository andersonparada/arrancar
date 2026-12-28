import { ref, watch, type Ref } from 'vue';

/**
 * Si la ventana de cobro está abierta. Se cierra sola cuando la venta quedó registrada, cuando resulta que ya estaba
 * guardada y cuando no se supo si quedó: esos avisos («Ver la venta», «No cobre de nuevo») van en la pantalla, detrás
 * de la ventana.
 */
export function usarVentanaDeCobro(
  venta: Ref<unknown>,
  yaGuardada: Ref<unknown>,
  sinConfirmar: Ref<boolean>,
): Ref<boolean> {
  const abierta = ref(false);
  watch([venta, yaGuardada, sinConfirmar], ([registrada, guardada, enDuda]) => {
    if (registrada || guardada || enDuda) abierta.value = false;
  });
  return abierta;
}
