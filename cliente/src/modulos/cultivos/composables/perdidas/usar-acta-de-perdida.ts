import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPerdidas, type Perdida } from '../../servicios/perdidas.api';
import { numeroDePerdida } from './detalles-de-perdida';
import { actaNueva, declaracionDelActa, problemaDelActa, type EdicionDeActa } from './edicion-de-acta';

/** Desde donde se abre el acta de una pérdida en otra pestaña. */
export const direccionDelActa = (perdidaId: string): string => apiPerdidas.direccionDelActa(perdidaId);

/** Adjuntar o reemplazar el acta (PDF o foto) de una pérdida; al salir bien avisa con la pérdida actualizada. */
export function usarActaDePerdida(alGuardar: (perdida: Perdida) => unknown) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeActa>(actaNueva());

  const abrir = (perdida: Perdida) => {
    errores.value = {};
    edicion.value = actaNueva(perdida);
  };

  async function guardar(): Promise<void> {
    const { perdida, archivo } = edicion.value;
    const problema = problemaDelActa(archivo);
    if (problema) errores.value = { archivo: problema };
    if (problema || !perdida || !archivo) return;
    let guardada = perdida;
    const subida = async () => {
      guardada = await apiPerdidas.subirActa(perdida.id, archivo, declaracionDelActa(edicion.value));
    };
    if (!(await enviar(subida))) return;
    avisos.exito(`Documento de la pérdida ${numeroDePerdida(perdida)} guardado.`);
    edicion.value = actaNueva();
    await alGuardar(guardada);
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, abrir, guardar, cerrar };
}
