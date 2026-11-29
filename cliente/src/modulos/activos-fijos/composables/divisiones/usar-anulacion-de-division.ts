import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDivisiones, type Division } from '../../servicios/divisiones.api';
import { mensajeDeAnulacionDeDivision } from './edicion-de-division';

/** La ventana de motivo para anular una división: qué vuelve al activo original. `alAnular` recibe la división anulada y refresca la ficha (o cambia de ficha). */
export function usarAnulacionDeDivision(alAnular: (division: Division) => Promise<void>) {
  const formulario = usarFormulario();
  const porAnular = ref<Division | null>(null);
  const motivo = ref('');
  const texto = computed(() => (porAnular.value ? mensajeDeAnulacionDeDivision(porAnular.value) : ''));

  function pedir(division: Division): void {
    motivo.value = '';
    formulario.errores.value = {};
    porAnular.value = division;
  }

  async function confirmar(): Promise<void> {
    const division = porAnular.value;
    if (!division) return;
    if (!(await formulario.enviar(() => apiDivisiones.anular(division.id, motivo.value.trim())))) return;
    porAnular.value = null;
    usarAvisos().exito('División anulada. Las piezas volvieron al activo original.');
    await alAnular(division);
  }

  const { errores, enviando } = formulario;
  return { porAnular, motivo, texto, errores, enviando, pedir, confirmar, cerrar: () => (porAnular.value = null) };
}
