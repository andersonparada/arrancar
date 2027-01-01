import { computed, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { confirmarElMesCerrado } from '@/modulos/core/utilidades/confirmar-mes-cerrado';
import type { TipoDeDocumento } from '../../servicios/documentos.api';
import { apiTiposDelRegimen, type TiposDelRegimen } from '../../servicios/tipos-del-regimen';
import { conTipo, type EdicionDeDocumento } from './edicion-de-documento';
import { avisoDelDocumento, familiaAProponer, opcionesSegunRegimen } from './tipos-segun-regimen';

/** Lo que dice el servidor para la fecha de emisión; una respuesta atrasada no pisa a la siguiente. */
function usarTiposDeLaFecha(edicion: EdicionDeDocumento) {
  const tipos = ref<TiposDelRegimen | null>(null);
  let pedido = 0;
  async function cargar(fecha: string): Promise<void> {
    const propio = ++pedido;
    if (!fecha) return;
    const leidos = await apiTiposDelRegimen.deLaFecha(fecha).catch(() => null);
    if (propio === pedido) tipos.value = leidos;
  }
  watch(() => edicion.fechaEmision, cargar, { immediate: true });
  return tipos;
}

/** `true` si se puede seguir: el tipo cabe o se confirmó que así dice el documento. */
const confirmarElTipo = async (aviso: string | null): Promise<boolean> =>
  !aviso ||
  usarAvisos().confirmar({
    titulo: 'El tipo de factura no es el de su régimen',
    mensaje: aviso,
    textoConfirmar: 'Registrarla así',
    textoCancelar: 'Corregir el tipo',
  });

/**
 * El tipo de documento según el régimen de la empresa en la fecha de emisión: se propone mientras no se elija a mano y,
 * si no cabe, se avisa y se pide confirmar al registrar.
 */
export function usarTiposDelRegistro(edicion: EdicionDeDocumento) {
  const tipos = usarTiposDeLaFecha(edicion);
  const aMano = ref(false);
  watch(tipos, () => {
    const familia = familiaAProponer(tipos.value);
    if (!aMano.value && familia) Object.assign(edicion, conTipo(edicion, familia));
  });
  const aviso = computed(() => avisoDelDocumento(tipos.value, edicion.tipo, edicion.tipoDte));
  return reactive({
    opciones: computed(() => opcionesSegunRegimen(tipos.value)),
    motivo: computed(() => tipos.value?.motivoSinTipos ?? null),
    aviso,
    confirmar: async () =>
      (await confirmarElMesCerrado(tipos.value?.avisoDeMesCerrado)) && confirmarElTipo(aviso.value),
    elegir(tipo: TipoDeDocumento): void {
      aMano.value = true;
      Object.assign(edicion, conTipo(edicion, tipo));
    },
  });
}

export type TiposDelRegistro = ReturnType<typeof usarTiposDelRegistro>;
