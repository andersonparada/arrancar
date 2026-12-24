import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';
import { resumenDeAnulacion } from './textos-del-dia';

/** Anular el día abierto, con su motivo y el resumen de lo que va a pasar. */
export function usarAnulacionDelDia(guardado: Ref<DiaGuardado | null>, recargar: () => Promise<unknown>) {
  const abierta = ref(false);
  const motivo = ref('');
  const { enviando, errores, enviar } = usarFormulario();
  const { moduloActivo } = usarSesion();
  const resumen = computed(() => (guardado.value ? resumenDeAnulacion(guardado.value, moduloActivo('cultivos')) : ''));

  function abrir(): void {
    motivo.value = '';
    errores.value = {};
    abierta.value = true;
  }

  async function anular(): Promise<void> {
    const dia = guardado.value;
    if (!dia || enviando.value || motivo.value.trim().length < 10) return;
    const bien = await enviar(() => apiDiasDeCuadrilla.anular(dia.id, motivo.value.trim()));
    if (!bien) return;
    abierta.value = false;
    usarAvisos().exito('Día anulado.');
    await recargar();
  }

  return { abierta, motivo, enviando, errores, resumen, abrir, anular, cerrar: () => (abierta.value = false) };
}
