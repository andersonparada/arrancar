import { computed, reactive, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiChequeras, type Chequera } from '../../servicios/chequeras.api';
import type { FormatoDeLaChequeraDetalle } from '../../servicios/tipos-de-formatos-de-cheque';
import { copiaDelFormato } from '../formatos-de-cheque/ajustes-de-formato';
import {
  ajusteAGuardar,
  ajusteCambio,
  edicionDelAjusteFino,
  problemasDelAjusteFino,
  type EdicionDelAjusteFino,
} from './ajuste-fino';

const tieneFormato = (chequera: Pick<Chequera, 'formatoDeChequeId' | 'plantillaDeCheque'>): boolean =>
  chequera.formatoDeChequeId !== null || chequera.plantillaDeCheque !== null;

/** Las capas del formato de la chequera y una copia para editar; `null` si no tiene formato o no se pudieron leer. */
async function leerElAjuste(
  chequera: Chequera,
): Promise<{ detalle: FormatoDeLaChequeraDetalle; edicion: EdicionDelAjusteFino } | null> {
  if (!tieneFormato(chequera)) return null;
  try {
    const detalle = await apiChequeras.formato(chequera.id);
    return { detalle, edicion: edicionDelAjusteFino(detalle) };
  } catch (error) {
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudo leer el formato de la chequera.');
    return null;
  }
}

/** Si el usuario cambió algo, qué problemas tiene lo que dejó y lo que se manda al guardar. */
function usarCalculoDelAjuste(
  detalle: Ref<FormatoDeLaChequeraDetalle | null>,
  edicion: Ref<EdicionDelAjusteFino | null>,
) {
  const guardado = computed(() => detalle.value?.capas.ajusteDeLaChequera ?? {});
  const cambio = computed(() => !!edicion.value && ajusteCambio(edicion.value, guardado.value));
  const problemas = computed(() =>
    edicion.value && cambio.value ? problemasDelAjusteFino(edicion.value.editado) : [],
  );
  /** `undefined` si no se tocó: el servidor conserva el que tenía. */
  const aMandar = () => (edicion.value && cambio.value ? ajusteAGuardar(edicion.value) : undefined);
  return { cambio, problemas, aMandar };
}

/**
 * El ajuste fino de la chequera abierta: trae sus tres capas, guarda una copia editable y calcula lo que se manda. Si
 * las capas no se pueden leer (formato dañado, sin permiso) la ventana sigue sirviendo para elegir otro formato.
 */
export function usarAjusteFinoDeChequera() {
  const detalle = ref<FormatoDeLaChequeraDetalle | null>(null);
  const edicion = ref<EdicionDelAjusteFino | null>(null);
  const cargando = ref(false);

  async function traer(chequera: Chequera): Promise<void> {
    cargando.value = true;
    const leido = await leerElAjuste(chequera);
    detalle.value = leido?.detalle ?? null;
    edicion.value = leido?.edicion ?? null;
    cargando.value = false;
  }

  const calculado = usarCalculoDelAjuste(detalle, edicion);
  const quitarTodo = () => {
    if (edicion.value) edicion.value.editado = copiaDelFormato(edicion.value.deAbajo);
  };
  const estado = reactive({ detalle, edicion, cargando, cambio: calculado.cambio, problemas: calculado.problemas });
  return { ajuste: estado, traerAjuste: traer, ajusteAMandar: calculado.aMandar, quitarTodoElAjuste: quitarTodo };
}
