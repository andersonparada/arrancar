import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiLotes, type Lote, type PropuestaDeLote } from '../../servicios/lotes.api';
import { datosDeLote, type EdicionDeLote } from './edicion-de-lote';
import { faltaParaGuardar } from './falta-para-guardar';
import { diferenciasDe, preguntasPendientes, type DiferenciasPorExplicar } from './que-paso';

interface Contexto {
  edicion: Ref<EdicionDeLote>;
  propuesta: Ref<PropuestaDeLote | null>;
  actualizar: () => Promise<void>;
}

const CONFIRMAR_TODO_PERDIDO = {
  titulo: '¿Se perdió todo?',
  mensaje: 'Los ingredientes salen de la bodega como perdidos y no entra nada de lo preparado.',
  textoConfirmar: 'Sí, se perdió todo',
  peligroso: true,
};

/** Manda el lote; si falta explicar una diferencia, deja las preguntas en vez de un error. */
async function mandar(
  edicion: EdicionDeLote,
  propuesta: PropuestaDeLote,
  preguntas: Ref<DiferenciasPorExplicar | null>,
) {
  try {
    return await apiLotes.anotar(datosDeLote(edicion, propuesta));
  } catch (error) {
    const sinExplicar = error instanceof ErrorApi && error.codigo === 'falta_explicar_la_diferencia';
    const diferencias = sinExplicar ? diferenciasDe(error.detalles) : null;
    if (!diferencias) throw error;
    preguntas.value = diferencias;
    return null;
  }
}

/** Guardar el lote: revisa lo que falta, pregunta qué pasó si el servidor lo pide y deja a la vista lo guardado. */
export function usarGuardadoDeLote({ edicion, propuesta, actualizar }: Contexto) {
  const { enviando, errores, enviar } = usarFormulario();
  const preguntas = ref<DiferenciasPorExplicar | null>(null);
  const guardado = ref<{ orden: Lote; avisos: string[] } | null>(null);
  const avisos = usarAvisos();

  function frenar(): boolean {
    const falta = faltaParaGuardar(edicion.value, propuesta.value);
    const sinContestar = preguntas.value && preguntasPendientes(edicion.value, preguntas.value);
    const mensaje = falta?.mensaje ?? (sinContestar ? 'Conteste qué pasó con lo que no coincide.' : null);
    if (mensaje) errores.value = { [falta?.campo ?? 'preguntas']: mensaje, general: mensaje };
    return mensaje !== null;
  }

  async function guardar(): Promise<void> {
    await actualizar();
    if (enviando.value || frenar()) return;
    if (edicion.value.sePerdioTodo && !(await avisos.confirmar(CONFIRMAR_TODO_PERDIDO))) return;
    await enviar(async () => {
      guardado.value = await mandar(edicion.value, propuesta.value!, preguntas);
    });
  }

  return { enviando, errores, preguntas, guardado, guardar };
}
