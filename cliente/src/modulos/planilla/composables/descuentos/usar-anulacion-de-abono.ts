import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { AbonoConAdvertencias } from '../../servicios/descuentos.api';
import { errorDelMotivo } from './cierre-de-descuento';
import type { VentanaConDescuento } from './usar-lista-de-abonos';

interface Datos<R> {
  edicion: Ref<VentanaConDescuento>;
  /** La llamada al servidor: anular un abono, un reintegro o una condonación. */
  anularEnElServidor: (descuentoId: string, id: string, motivo: string) => Promise<R>;
  alTerminar: (respuesta?: R) => Promise<void>;
  /** Para decir lo que va a pasar antes de enviar. */
  confirmar?: () => Promise<boolean>;
}

/** Deja el error del motivo en el formulario y dice si sirve. */
function revisarMotivo(motivo: string, errores: Ref<Record<string, string>>): boolean {
  const problema = errorDelMotivo(motivo);
  errores.value = problema ? { motivo: problema } : {};
  return !problema;
}

interface EnCurso {
  anulando: Ref<string | null>;
  motivo: Ref<string>;
  errores: Ref<Record<string, string>>;
}

/** El descuento y la fila que se anula, si el motivo sirve y se confirma; `null` si no se envía. */
async function loQueSeAnula<R>({ edicion, confirmar }: Datos<R>, { anulando, motivo, errores }: EnCurso) {
  const descuentoId = edicion.value.descuento?.id;
  const id = anulando.value;
  if (!revisarMotivo(motivo.value, errores) || !descuentoId || !id) return null;
  return !confirmar || (await confirmar()) ? { descuentoId, id } : null;
}

/** Anular un movimiento de un descuento con su motivo, dentro de su fila; el servidor decide si procede. */
export function usarAnulacionDeAbono<R = AbonoConAdvertencias>(datos: Datos<R>) {
  const { anularEnElServidor, alTerminar } = datos;
  const formulario = usarFormulario();
  const anulando = ref<string | null>(null);
  const motivo = ref('');

  const empezar = (abonoId: string): void => {
    anulando.value = abonoId;
    motivo.value = '';
    formulario.errores.value = {};
  };

  async function anular(): Promise<void> {
    const fila = await loQueSeAnula(datos, { anulando, motivo, errores: formulario.errores });
    if (!fila) return;
    let respuesta: R | undefined;
    const motivoLimpio = motivo.value.trim();
    const llamada = async () => (respuesta = await anularEnElServidor(fila.descuentoId, fila.id, motivoLimpio));
    if (!(await formulario.enviar(llamada))) return;
    anulando.value = null;
    await alTerminar(respuesta);
  }
  return { formulario, anulando, motivo, empezar, anular, cancelar: () => (anulando.value = null) };
}
