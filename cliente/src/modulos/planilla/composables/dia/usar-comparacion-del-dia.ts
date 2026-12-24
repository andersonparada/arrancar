import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { ConsultaDelDia, DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';

/**
 * «Abrir y comparar»: muestra lo que ya está guardado sin tocar lo que se estaba escribiendo; de ahí se decide si se abre
 * para corregirlo.
 */
export function usarComparacionDelDia(consulta: Ref<ConsultaDelDia | null>, abrir: () => Promise<unknown>) {
  const comparado = ref<DiaGuardado | null>(null);
  const trayendo = ref(false);

  async function comparar(): Promise<void> {
    if (!consulta.value || trayendo.value) return;
    trayendo.value = true;
    try {
      const { diaId } = await apiDiasDeCuadrilla.pantalla(consulta.value);
      if (!diaId) return usarAvisos().info('Ese día ya no está guardado: puede guardarlo.');
      comparado.value = await apiDiasDeCuadrilla.obtener(diaId);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo abrir el día.');
    } finally {
      trayendo.value = false;
    }
  }

  const cerrar = () => void (comparado.value = null);
  async function corregir(): Promise<void> {
    cerrar();
    await abrir();
  }

  return { comparado, trayendo, comparar, cerrar, corregir };
}
