import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDeterioros, type Deterioro } from '../../servicios/deterioros.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { tituloDeDeterioro } from './detalles-de-deterioro';

/** La anulación de un deterioro desde la lista: elige cuál y pide el motivo en la ventana común. */
export function usarAnulacionDeDeterioro(alAnular: () => Promise<void> | void) {
  const avisos = usarAvisos();
  const elegido = ref<Deterioro | null>(null);
  const ventana = usarVentanaDeMotivo(
    (motivo) => apiDeterioros.anular(elegido.value!.id, motivo),
    async () => {
      avisos.exito(`${tituloDeDeterioro(elegido.value!)} anulado.`);
      await alAnular();
    },
  );

  return {
    ...ventana,
    elegido,
    anular(deterioro: Deterioro): void {
      elegido.value = deterioro;
      ventana.abrir();
    },
  };
}
