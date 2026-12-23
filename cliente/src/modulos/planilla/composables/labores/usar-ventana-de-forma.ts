import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLabores } from '../../servicios/labores.api';
import type { FormaDeLabor, Labor } from '../../servicios/labores.tipos';
import { datosDeForma, edicionDeForma, edicionDeFormaNueva, formaNueva, type EdicionDeForma } from './edicion-de-forma';

function enviarForma(laborId: string, edicion: EdicionDeForma): Promise<Labor> {
  const datos = datosDeForma(edicion);
  return edicion.id ? apiLabores.actualizarForma(laborId, edicion.id, datos) : apiLabores.crearForma(laborId, datos);
}

/** La ventana de una forma de pago. `alCrear` recibe la nueva, para pedir su precio de una vez. */
export function usarVentanaDeForma(labor: Ref<Labor | null>, alCrear: (forma: FormaDeLabor) => unknown) {
  const edicion = ref<EdicionDeForma | null>(null);
  const { enviando, errores, enviar } = usarFormulario();

  function abrir(forma: FormaDeLabor | null): void {
    errores.value = {};
    edicion.value = forma ? edicionDeForma(forma) : edicionDeFormaNueva();
  }

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    const antes = labor.value;
    if (!actual || !antes) return;
    let despues: Labor | null = null;
    const aceptada = await enviar(async () => (despues = await enviarForma(antes.id, actual)));
    if (!aceptada || !despues) return;
    labor.value = despues;
    edicion.value = null;
    usarAvisos().exito(actual.id ? 'Forma de pago actualizada.' : 'Forma de pago agregada.');
    const nueva = actual.id ? null : formaNueva(antes.formas, (despues as Labor).formas);
    if (nueva) await alCrear(nueva);
  }

  return { edicion, enviando, errores, abrir, guardar, cerrar: () => (edicion.value = null) };
}

export type VentanaDeFormaEnUso = ReturnType<typeof usarVentanaDeForma>;
