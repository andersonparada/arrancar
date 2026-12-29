import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiIntereses, type EstadoDeIntereses } from '../../servicios/intereses.api';
import { VERSION_DEL_AVISO } from './edicion-de-intereses';

/** La ventana: lo que se escribe, abrirla y cerrarla. */
function usarVentanaDeEncendido(errores: { value: Record<string, string> }) {
  const abierta = ref(false);
  const edicion = reactive({ motivo: '', aceptaElAviso: false });
  const cerrar = () => void (abierta.value = false);

  function abrir(): void {
    Object.assign(edicion, { motivo: '', aceptaElAviso: false });
    errores.value = {};
    abierta.value = true;
  }

  return { abierta, edicion, abrir, cerrar };
}

/** Encender y apagar el interés por mora de la empresa: el motivo y la aceptación del aviso quedan guardados. */
export function usarEncendidoDeIntereses() {
  const carga = usarCarga<EstadoDeIntereses | null>(
    () => apiIntereses.estado(),
    null,
    'No se pudo revisar el interés por mora.',
  );
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const ventana = usarVentanaDeEncendido(formulario.errores);
  const encendido = computed(() => carga.datos.value?.encendido ?? false);

  async function guardar(): Promise<void> {
    const apagando = encendido.value;
    const { motivo } = ventana.edicion;
    const enviar = () => (apagando ? apiIntereses.apagar(motivo) : apiIntereses.encender(motivo, VERSION_DEL_AVISO));
    if (!(await formulario.enviar(enviar))) return;
    ventana.cerrar();
    avisos.exito(apagando ? 'El interés por mora quedó apagado.' : 'El interés por mora quedó encendido.');
    await Promise.all([carga.cargar(), sesion.cargar()]);
  }

  const { enviando, errores } = formulario;
  return reactive({ ...carga, ...ventana, encendido, enviando, errores, guardar });
}
