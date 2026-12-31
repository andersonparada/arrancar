import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConexiones, type Conexion } from '../servicios/conexiones.api';
import { revisarElAvisoDeFacturas } from './usar-aviso-de-facturas';

/** Vuelve a dejar salir lo de una conexión detenida; el motivo queda en la auditoría. */
export function usarReanudacion(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const conexion = ref<Conexion | null>(null);
  const motivo = ref<string | null>('');
  const { enviando, errores, enviar } = usarFormulario();

  function abrir(una: Conexion): void {
    conexion.value = una;
    motivo.value = '';
    errores.value = {};
  }

  async function reanudar(): Promise<void> {
    const { id } = conexion.value!;
    if (!(await enviar(() => apiConexiones.reanudar(id, motivo.value?.trim() ?? '')))) return;
    conexion.value = null;
    avisos.exito('Conexión reanudada: lo pendiente vuelve a salir.');
    revisarElAvisoDeFacturas();
    await alCambiar();
  }

  return { conexion, motivo, enviando, errores, abrir, reanudar, cerrar: () => (conexion.value = null) };
}
