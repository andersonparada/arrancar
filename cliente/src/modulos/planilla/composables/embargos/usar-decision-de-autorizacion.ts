import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos, type DetalleDeAutorizacion } from '../../servicios/embargos.api';
import type { Autorizacion } from '../../servicios/embargos.tipos';
import { errorDeLaNota, preguntaDe, type Decision } from './decision-de-autorizacion';
import { casillaDeAutorizar } from './textos-de-autorizaciones';

interface Escrito {
  nota: string;
  revisado: boolean;
  /** El resumen de lo que se vio al autorizar una liberación. */
  huella?: string;
}

function llamar(decision: Decision, id: string, { nota, revisado, huella }: Escrito) {
  if (decision === 'retirar') return apiEmbargos.retirar(id);
  if (decision === 'quitar') return apiEmbargos.quitar(id, nota);
  const casilla =
    decision === 'autorizar' && revisado
      ? { revisoElDocumento: true, ...(huella ? { huellaDeLoRevisado: huella } : {}) }
      : {};
  return apiEmbargos.resolver(id, { decision, ...(nota ? { motivo: nota } : {}), ...casilla });
}

/** La nota y, al autorizar lo que la pide, la casilla. */
function erroresDeLaDecision(
  decision: Decision,
  { nota, revisado, solicitud }: { nota: string; revisado: boolean; solicitud: Autorizacion | undefined },
): Record<string, string> {
  const problema = errorDeLaNota(decision, nota);
  const falta = decision === 'autorizar' && !!solicitud && !!casillaDeAutorizar(solicitud) && !revisado;
  return {
    ...(problema ? { nota: problema } : {}),
    ...(falta ? { revisado: 'Confirme que revisó el documento antes de autorizar.' } : {}),
  };
}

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

/** La nota y la casilla de quien decide; se vacían al abrir otra solicitud. */
function usarLoEscrito() {
  const nota = ref('');
  const revisado = ref(false);
  const limpiar = () => {
    nota.value = '';
    revisado.value = false;
  };
  return { nota, revisado, limpiar };
}

const loEscrito = (
  detalle: DetalleDeAutorizacion | null,
  { nota, revisado }: { nota: Ref<string>; revisado: Ref<boolean> },
): Escrito => ({
  nota: nota.value.trim(),
  revisado: revisado.value,
  huella: detalle?.loRevisado?.huellaDeLoRevisado,
});

/** Autorizar, rechazar, retirar o dejar sin efecto la solicitud abierta. */
export function usarDecisionDeAutorizacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { abierta, detalle, abrir } = usarDetalle();
  const { nota, revisado, limpiar } = usarLoEscrito();

  const ver = (id: string) => {
    errores.value = {};
    limpiar();
    return abrir(id);
  };

  async function decidir(decision: Decision): Promise<void> {
    const solicitud = detalle.value?.autorizacion;
    const escrito = loEscrito(detalle.value, { nota, revisado });
    errores.value = erroresDeLaDecision(decision, { ...escrito, solicitud });
    if (!solicitud || Object.keys(errores.value).length) return;
    const { exito, ...pregunta } = preguntaDe(decision, solicitud, detalle.value!.resolucion);
    if (!(await avisos.confirmar(pregunta))) return;
    const hecho = await enviar(() => llamar(decision, solicitud.id, escrito));
    // Aunque falle (otra persona ya la resolvió, o cambió lo que decía), la lista se pone al día.
    if (hecho) avisos.exito(exito);
    abierta.value = !hecho;
    await recargar();
  }

  const cerrar = () => (abierta.value = false);
  return { abierta, detalle, nota, revisado, enviando, errores, ver, decidir, cerrar };
}
