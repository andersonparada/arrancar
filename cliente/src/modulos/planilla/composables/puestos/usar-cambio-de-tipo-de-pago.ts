import { ref, onMounted, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPuestos, type ConceptoDeSistemaDelPuesto, type TipoDePago } from '../../servicios/puestos.api';
import { aplicarPropuesta, type EdicionDePuesto } from './edicion-de-puesto';
import { unidadSegunElTipo } from './opciones-de-puesto';

/** Pide la propuesta del servidor para un tipo de pago; si llegan varias seguidas, solo vale la última. */
function usarPropuesta(edicion: Ref<EdicionDePuesto>) {
  const avisos = usarAvisos();
  const proponiendo = ref(false);
  const deSistema = ref<ConceptoDeSistemaDelPuesto[]>([]);
  let ultimaPeticion = 0;

  async function proponer(tipo: TipoDePago): Promise<void> {
    const esta = ++ultimaPeticion;
    proponiendo.value = true;
    try {
      const propuesta = await apiPuestos.proponer(tipo);
      if (esta !== ultimaPeticion) return;
      edicion.value = aplicarPropuesta(edicion.value, propuesta);
      deSistema.value = propuesta.conceptosDeSistema;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron proponer los conceptos del puesto.');
    } finally {
      if (esta === ultimaPeticion) proponiendo.value = false;
    }
  }

  return { proponer, proponiendo, deSistema };
}

/**
 * Cómo se paga decide la unidad del salario y, en un puesto nuevo, la clase de trabajo y los conceptos de oficio que
 * propone el servidor. Al editar solo se ajusta la unidad: los conceptos del puesto no se reemplazan solos.
 */
export function usarCambioDeTipoDePago(edicion: Ref<EdicionDePuesto>, esNuevo: boolean) {
  const { proponer, proponiendo, deSistema } = usarPropuesta(edicion);

  async function cambiarTipoDePago(tipo: TipoDePago): Promise<void> {
    edicion.value.tipoDePago = tipo;
    edicion.value.unidadDelSalario = unidadSegunElTipo(edicion.value.unidadDelSalario, tipo);
    if (esNuevo) await proponer(tipo);
  }

  if (esNuevo) onMounted(() => void proponer(edicion.value.tipoDePago));
  return { cambiarTipoDePago, proponiendo, deSistema };
}
