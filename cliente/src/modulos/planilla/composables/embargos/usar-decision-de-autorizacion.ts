import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos, type DetalleDeAutorizacion } from '../../servicios/embargos.api';
import { errorDeLaNota, preguntaDe, type Decision } from './decision-de-autorizacion';

function llamar(decision: Decision, id: string, nota: string): Promise<unknown> {
  if (decision === 'retirar') return apiEmbargos.retirar(id);
  if (decision === 'quitar') return apiEmbargos.quitar(id, nota);
  return apiEmbargos.resolver(id, { decision, ...(nota ? { motivo: nota } : {}) });
}

const erroresDeLaNota = (decision: Decision, nota: string): Record<string, string> => {
  const problema = errorDeLaNota(decision, nota);
  return problema ? { nota: problema } : {};
};

/** La solicitud abierta, con lo que hace falta para decidirla. */
function usarDetalle() {
  const avisos = usarAvisos();
  const abierta = ref(false);
  const detalle = ref<DetalleDeAutorizacion | null>(null);

  async function abrir(id: string): Promise<void> {
    abierta.value = true;
    detalle.value = null;
    try {
      const traido = await apiEmbargos.autorizacion(id);
      if (abierta.value) detalle.value = traido;
    } catch (error) {
      abierta.value = false;
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir la solicitud.');
    }
  }
  return { abierta, detalle, abrir };
}

/** Autorizar, rechazar, retirar o dejar sin efecto la solicitud abierta. */
export function usarDecisionDeAutorizacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { abierta, detalle, abrir } = usarDetalle();
  const nota = ref('');

  const ver = (id: string) => {
    errores.value = {};
    nota.value = '';
    return abrir(id);
  };

  async function decidir(decision: Decision): Promise<void> {
    const solicitud = detalle.value?.autorizacion;
    errores.value = erroresDeLaNota(decision, nota.value);
    if (!solicitud || Object.keys(errores.value).length) return;
    const { exito, ...pregunta } = preguntaDe(decision, solicitud, detalle.value!.resolucion);
    if (!(await avisos.confirmar(pregunta))) return;
    const hecho = await enviar(() => llamar(decision, solicitud.id, nota.value.trim()));
    // Aunque falle (otra persona ya la resolvió, o cambió lo que decía), la lista se pone al día.
    if (hecho) avisos.exito(exito);
    abierta.value = !hecho;
    await recargar();
  }

  const cerrar = () => (abierta.value = false);
  return { abierta, detalle, nota, enviando, errores, ver, decidir, cerrar };
}
