import { onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiIntereses } from '../../servicios/intereses.api';

/**
 * La reserva de intereses que lleva el recibo (Código Civil, art. 1403). Se pide siempre: un recibo conserva la suya aunque
 * la mora se haya apagado después; con ella apagada, no poder revisarla no se avisa.
 */
export function usarReservaDelRecibo(cobroId: string) {
  const sesion = usarSesion();
  const reserva = ref<string | null>(null);
  const fallo = ref(false);
  onMounted(async () => {
    try {
      reserva.value = (await apiIntereses.reservaDelRecibo(cobroId)).texto;
    } catch {
      fallo.value = Boolean(sesion.config('cuentas-por-cobrar.funciones.intereses', false));
    }
  });
  return { reserva, fallo };
}
