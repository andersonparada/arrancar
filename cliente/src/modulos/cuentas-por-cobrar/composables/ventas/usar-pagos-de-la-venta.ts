import { computed, ref } from 'vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { pagoVacio, problemaDelCobro, type MedioParaCobrar, type PagoEnEdicion } from '../edicion-de-cobro';

/** Las filas de pago de una venta o de una entrega: agregar, quitar, cuánto suman y qué corregir. */
export function usarPagosDeLaVenta(medios: () => MedioParaCobrar[]) {
  const pagos = ref<PagoEnEdicion[]>([]);
  let siguiente = 1;
  const efectivo = () => medios().find((medio) => medio.esEfectivo) ?? medios()[0] ?? null;
  const pagado = computed(() => pagos.value.reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0));

  /** Deja una sola fila en efectivo con ese monto; `0` la deja vacía para escribirlo. */
  function reiniciar(monto: number): void {
    pagos.value = [pagoVacio(siguiente++, efectivo()?.id ?? null, monto)];
  }

  function agregar(monto: number): void {
    const otro = medios().find((medio) => medio.id !== pagos.value.at(-1)?.medioId) ?? efectivo();
    pagos.value = [...pagos.value, pagoVacio(siguiente++, otro?.id ?? null, Math.max(monto, 0))];
  }

  const problema = () => problemaDelCobro(pagos.value, medios());
  return { pagos, pagado, reiniciar, agregar, problema };
}
