import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSolicitudes, type Solicitud } from '../servicios/solicitudes.api';

/** Registrar en su mes una factura certificada cuando ese mes ya se declaró. */
export function usarRegistroEnSuMes(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const solicitud = ref<Solicitud | null>(null);
  const motivo = ref('');

  function abrir(una: Solicitud): void {
    motivo.value = '';
    errores.value = {};
    solicitud.value = una;
  }

  const cerrar = () => (solicitud.value = null);

  async function guardar(): Promise<void> {
    if (!motivo.value.trim()) {
      errores.value = { motivo: 'Escriba por qué se registra en un mes ya declarado.' };
      return;
    }
    const id = solicitud.value!.id;
    if (!(await enviar(() => apiSolicitudes.registrarEnSuMes(id, motivo.value.trim())))) return;
    cerrar();
    avisos.exito('Registrada en su mes. Rectifique la declaración de ese mes.');
    await alCambiar();
  }

  return { solicitud, motivo, errores, enviando, abrir, cerrar, guardar };
}
