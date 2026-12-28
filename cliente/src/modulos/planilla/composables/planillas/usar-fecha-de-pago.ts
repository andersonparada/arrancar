import { computed, type ComputedRef } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';

/** Cambiar la fecha de pago de una planilla de vacaciones en borrador, sin descartarla. */
export function usarFechaDePago(planilla: ComputedRef<Planilla | null>, recargar: () => Promise<void>) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const sePuede = computed(
    () =>
      planilla.value?.tipo === 'vacaciones' &&
      planilla.value.estado === 'borrador' &&
      sesion.puede('planilla.planillas.crear'),
  );

  async function guardar(fechaDePago: string): Promise<void> {
    const id = planilla.value?.id;
    if (!id) return;
    if (!(await enviar(() => apiPlanillas.cambiarFechaDePago(id, fechaDePago)))) return;
    avisos.exito('Fecha de pago cambiada.');
    await recargar();
  }

  return { sePuede, enviando, errores, guardar };
}
