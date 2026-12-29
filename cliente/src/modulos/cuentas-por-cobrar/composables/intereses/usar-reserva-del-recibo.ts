import { onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiIntereses } from '../../servicios/intereses.api';

/** La reserva de intereses que lleva el recibo (Código Civil, art. 1403); con el interés apagado no se pide. */
export function usarReservaDelRecibo(cobroId: string) {
  const sesion = usarSesion();
  const reserva = ref<string | null>(null);
  const fallo = ref(false);
  onMounted(async () => {
    if (!sesion.config('cuentas-por-cobrar.funciones.intereses', false)) return;
    try {
      reserva.value = (await apiIntereses.reservaDelRecibo(cobroId)).texto;
    } catch {
      fallo.value = true;
    }
  });
  return { reserva, fallo };
}
