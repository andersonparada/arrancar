import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCierres } from '../../servicios/cierres.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { nombreDelMes, textoDeReapertura } from './logica-de-cierre';

/** Reabrir el último mes cerrado, con su motivo (queda en la auditoría). */
export function usarReaperturaDelMes(alReabrir: () => Promise<void>) {
  const avisos = usarAvisos();
  const periodo = ref('');
  const ventana = usarVentanaDeMotivo(
    (motivo) => apiCierres.reabrir(periodo.value, motivo),
    async () => {
      avisos.exito(`${nombreDelMes(periodo.value)} quedó reabierto.`);
      await alReabrir();
    },
  );

  function pedir(mes: string): void {
    periodo.value = mes;
    ventana.abrir();
  }

  return {
    ...ventana,
    pedir,
    titulo: computed(() => `Reabrir ${nombreDelMes(periodo.value)}`),
    resumen: computed(() => textoDeReapertura(periodo.value)),
    cerrar: () => (ventana.edicion.value.abierta = false),
  };
}
