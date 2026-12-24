import { computed, ref } from 'vue';
import {
  hayPagosPorRevisar,
  pagadoDe,
  pagoVacio,
  problemaDelCobro,
  type MedioParaCobrar,
  type PagoEnEdicion,
} from '../edicion-de-cobro';

/** Las filas de pago de una venta o de una entrega: agregar, quitar, cuánto suman y qué corregir. */
export function usarPagosDeLaVenta(medios: () => MedioParaCobrar[]) {
  const pagos = ref<PagoEnEdicion[]>([]);
  let siguiente = 1;
  const efectivo = () => medios().find((medio) => medio.esEfectivo) ?? medios()[0] ?? null;
  const pagado = computed(() => pagadoDe(pagos.value));
  const porRevisar = computed(() => hayPagosPorRevisar(pagos.value, medios()));

  /** Deja una sola fila en efectivo con ese monto; `0` la deja vacía para escribirlo. */
  function reiniciar(monto: number): void {
    pagos.value = [pagoVacio(siguiente++, efectivo()?.id ?? null, monto)];
  }

  function agregar(monto: number): void {
    const otro = medios().find((medio) => medio.id !== pagos.value.at(-1)?.medioId) ?? efectivo();
    pagos.value = [...pagos.value, pagoVacio(siguiente++, otro?.id ?? null, Math.max(monto, 0))];
  }

  const problema = () => problemaDelCobro(pagos.value, medios());
  return { pagos, pagado, porRevisar, reiniciar, agregar, problema };
}
