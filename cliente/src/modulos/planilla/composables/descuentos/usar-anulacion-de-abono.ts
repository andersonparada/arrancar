import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { AbonoConAdvertencias } from '../../servicios/descuentos.api';
import { errorDelMotivo } from './cierre-de-descuento';
import type { VentanaConDescuento } from './usar-lista-de-abonos';

interface Datos {
  edicion: Ref<VentanaConDescuento>;
  /** La llamada al servidor: anular un abono o un reintegro. */
  anularEnElServidor: (descuentoId: string, id: string, motivo: string) => Promise<AbonoConAdvertencias>;
  alTerminar: (respuesta?: AbonoConAdvertencias) => Promise<void>;
}

/** Anular un abono o un reintegro con su motivo, dentro de su fila; el servidor decide si procede. */
export function usarAnulacionDeAbono({ edicion, anularEnElServidor, alTerminar }: Datos) {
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
    const llamada = async () => (respuesta = await anularEnElServidor(descuentoId, abonoId, motivoLimpio));
    if (!(await formulario.enviar(llamada))) return;
    anulando.value = null;
    await alTerminar(respuesta);
  }
  return { formulario, anulando, motivo, empezar, anular, cancelar: () => (anulando.value = null) };
}
