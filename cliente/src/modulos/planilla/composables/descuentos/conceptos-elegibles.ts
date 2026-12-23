import { computed, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDescuentos } from '../../servicios/descuentos.api';
import type { ClaseDeDescuento, ConceptoElegible } from '../../servicios/descuentos.tipos';

const SIN_CONCEPTOS: ConceptoElegible[] = [];

export const opcionesDeConcepto = (conceptos: ConceptoElegible[], clase: ClaseDeDescuento | null) =>
  conceptos.filter((concepto) => concepto.clase === clase).map(({ id, nombre }) => ({ valor: id, texto: nombre }));

/** Los conceptos que se pueden elegir para la clase; con uno solo no hay nada que elegir. */
export function usarConceptosElegibles(clase: Ref<ClaseDeDescuento | null>) {
  const { datos } = usarCarga(
    () => apiDescuentos.conceptosElegibles(),
    SIN_CONCEPTOS,
    'No se pudieron cargar los conceptos.',
  );
  const opciones = computed(() => opcionesDeConcepto(datos.value, clase.value));
  return { opciones, hayDondeElegir: computed(() => opciones.value.length > 1) };
}
