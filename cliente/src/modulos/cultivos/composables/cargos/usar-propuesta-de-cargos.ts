import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCargosDeDepreciacion, type PropuestaDeCargos } from '../../servicios/cargos-de-depreciacion.api';
import { decisionesDeLaPropuesta, primerDiaDelMes, type EdicionDeCargos } from './edicion-de-cargos';

/** Pide la propuesta; si el servidor falla, avisa con su mensaje y devuelve `null`. */
async function pedirPropuesta(localidadId: string, mes: string): Promise<PropuestaDeCargos | null> {
  try {
    return await apiCargosDeDepreciacion.proponer(localidadId, mes);
  } catch (error) {
    usarAvisos().error(error instanceof Error ? error.message : 'No se pudo calcular la depreciación del mes.');
    return null;
  }
}

/**
 * Pide al servidor los activos con depreciación cada vez que cambia la localidad o el mes, y los marca por omisión.
 * Ignora las respuestas que llegan tarde.
 */
export function usarPropuestaDeCargos(edicion: Ref<EdicionDeCargos>) {
  const propuesta = ref<PropuestaDeCargos | null>(null);
  const calculando = ref(false);
  let vuelta = 0;

  async function calcular(): Promise<void> {
    const mes = primerDiaDelMes(edicion.value.mes);
    const localidadId = edicion.value.localidadId;
    const mia = ++vuelta;
    propuesta.value = null;
    calculando.value = edicion.value.abierta && !!localidadId && !!mes;
    if (!calculando.value || !localidadId || !mes) return;
    const recibida = await pedirPropuesta(localidadId, mes);
    if (mia !== vuelta) return;
    calculando.value = false;
    propuesta.value = recibida;
    if (recibida) edicion.value.decisiones = decisionesDeLaPropuesta(recibida);
  }

  watch(() => [edicion.value.abierta, edicion.value.localidadId, edicion.value.mes], calcular);
  return { propuesta, calculando };
}
