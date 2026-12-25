import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiReportes, type HechoSinPartida } from '../../servicios/reportes.api';
import { errorDelMotivoDeResolucion } from './resolucion-de-hecho';

/** La ventana para marcar resuelto un pendiente, con su motivo. */
export function usarResolucionDeHecho(alResolver: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const hecho = ref<HechoSinPartida | null>(null);
  const motivo = ref('');
  const partida = ref('');

  function abrir(elegido: HechoSinPartida): void {
    errores.value = {};
    motivo.value = '';
    partida.value = '';
    hecho.value = elegido;
  }

  async function guardar(): Promise<void> {
    const actual = hecho.value;
    const problema = errorDelMotivoDeResolucion(motivo.value);
    errores.value = problema ? { motivo: problema } : {};
    if (!actual || problema) return;
    const datos = { motivo: motivo.value.trim(), partida: partida.value.trim() || undefined };
    if (!(await enviar(() => apiReportes.resolverHecho(actual.eventoId, datos)))) return;
    avisos.exito('El pendiente quedó resuelto.');
    hecho.value = null;
    await alResolver();
  }

  return { hecho, motivo, partida, enviando, errores, abrir, guardar, cerrar: () => (hecho.value = null) };
}
