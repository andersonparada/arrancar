import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos } from '../../servicios/presupuestos.api';

/** Marcar o quitar el presupuesto principal de sus meses; siempre pide el motivo. */
export function usarPrincipal(presupuestoId: string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const motivo = ref('');

  function abrir(): void {
    motivo.value = '';
    errores.value = {};
    abierta.value = true;
  }

  async function guardar(esPrincipal: boolean): Promise<void> {
    const datos = { esPrincipal, motivo: motivo.value.trim() };
    if (!(await enviar(() => apiPresupuestos.principal(presupuestoId, datos)))) return;
    avisos.exito(esPrincipal ? 'Quedó como presupuesto principal.' : 'Ya no es el principal.');
    abierta.value = false;
    await recargar();
  }

  return { abierta, motivo, enviando, errores, abrir, guardar };
}
