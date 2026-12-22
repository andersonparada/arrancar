import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type AbonoConAdvertencias } from '../../servicios/descuentos.api';
import type { EdicionDeAbono } from './abono-de-descuento';
import { errorDelMotivo } from './cierre-de-descuento';

interface Datos {
  edicion: Ref<EdicionDeAbono>;
  alTerminar: (respuesta?: AbonoConAdvertencias) => Promise<void>;
}

/** Anular un abono con su motivo, dentro de la fila del abono; el servidor decide si procede (causa del cierre). */
export function usarAnulacionDeAbono({ edicion, alTerminar }: Datos) {
  const formulario = usarFormulario();
  const anulando = ref<string | null>(null);
  const motivo = ref('');

  const empezar = (abonoId: string): void => {
    anulando.value = abonoId;
    motivo.value = '';
    formulario.errores.value = {};
  };

  async function anular(): Promise<void> {
    const descuentoId = edicion.value.descuento?.id;
    const abonoId = anulando.value;
    const problema = errorDelMotivo(motivo.value);
    formulario.errores.value = problema ? { motivo: problema } : {};
    if (problema || !descuentoId || !abonoId) return;
    let respuesta: AbonoConAdvertencias | undefined;
    const motivoLimpio = motivo.value.trim();
    const llamada = async () => (respuesta = await apiDescuentos.anularAbono(descuentoId, abonoId, motivoLimpio));
    if (!(await formulario.enviar(llamada))) return;
    anulando.value = null;
    await alTerminar(respuesta);
  }
  return { formulario, anulando, motivo, empezar, anular, cancelar: () => (anulando.value = null) };
}
