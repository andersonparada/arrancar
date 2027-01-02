import { ref, watch, type Ref } from 'vue';
import type { RespuestaSobreLasVentas, VentasPorLigar } from '@/modulos/core/utilidades/ventas-anotadas';
import type { FacturaEnEdicion } from './edicion-de-factura';
import type { VentasElegidas } from './factura-ligada';

/** Liga lo elegido; una vez registrado deja de estar elegido y, si se rechaza, se conserva. */
function usarRegistro(
  elegidas: Ref<VentasElegidas | null>,
  ligar: (respuesta: RespuestaSobreLasVentas) => Promise<unknown>,
) {
  const enviando = ref(false);
  async function registrar(alRechazar: (rechazadas: VentasElegidas, error: unknown) => void): Promise<void> {
    const pedidas = elegidas.value;
    if (!pedidas || enviando.value) return;
    enviando.value = true;
    try {
      await ligar(pedidas.respuesta);
      elegidas.value = null;
    } catch (error) {
      alRechazar(pedidas, error);
    } finally {
      enviando.value = false;
    }
  }
  return { enviando, registrar };
}

/**
 * Las ventas elegidas desde el aviso: se quedan en el formulario y se registran con su confirmación, como cualquier
 * venta. Se sueltan si cambia aquello con lo que se eligieron: el cliente, la fecha o el total.
 */
export function usarVentasElegidas(
  factura: () => FacturaEnEdicion,
  clienteId: () => string | null,
  ligar: (respuesta: RespuestaSobreLasVentas) => Promise<unknown>,
) {
  const elegidas = ref<VentasElegidas | null>(null);
  const quitar = (): void => {
    elegidas.value = null;
  };
  watch([() => factura().total, () => factura().fechaDeEmision, clienteId], quitar);

  function guardar(respuesta: RespuestaSobreLasVentas, halladas: VentasPorLigar): void {
    elegidas.value = { respuesta, halladas, ids: respuesta.ventasAnotadas ?? [] };
  }
  return { elegidas, guardar, quitar, ...usarRegistro(elegidas, ligar) };
}
