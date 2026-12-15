import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import type { MotivoDeAusencia } from '../../servicios/novedades.api';
import { conceptosPorForma, type ConceptosDeCaptura } from './novedades-de-captura';

const SIN_CONCEPTOS: Concepto[] = [];

/** Si hay un solo concepto posible, queda elegido: es un toque menos para quien captura. */
export function elegirElUnico(opciones: { valor: string }[], actual: string | null): string | null {
  if (actual && opciones.some((o) => o.valor === actual)) return actual;
  return opciones.length === 1 ? (opciones[0]?.valor ?? null) : null;
}

const opcionesDe = (conceptos: Concepto[]) => ({
  dia: conceptosPorForma(conceptos, 'por_dia'),
  horas: conceptosPorForma(conceptos, 'por_hora'),
  unidades: conceptosPorForma(conceptos, 'por_unidad'),
});

/**
 * Los conceptos con los que se pagan los días, las horas extra y las unidades, y el motivo de las faltas. Sin permiso
 * para ver los conceptos las listas salen vacías y la pantalla lo explica.
 */
export function usarConceptosDeCaptura() {
  const siFalla = 'No se pudieron cargar los conceptos.';
  const carga = usarCarga(() => apiConceptos.listar().catch(() => SIN_CONCEPTOS), SIN_CONCEPTOS, siFalla);
  const opciones = computed(() => opcionesDe(carga.datos.value));
  const dia = ref<string | null>(null);
  const horas = ref<string | null>(null);
  const unidades = ref<string | null>(null);
  const motivo = ref<MotivoDeAusencia>('injustificada');

  watch(opciones, (todas) => {
    dia.value = elegirElUnico(todas.dia, dia.value);
    horas.value = elegirElUnico(todas.horas, horas.value);
    unidades.value = elegirElUnico(todas.unidades, unidades.value);
  });
  const elegidos = computed<ConceptosDeCaptura>(() => ({
    dia: dia.value,
    horas: horas.value,
    unidades: unidades.value,
    motivoDeAusencia: motivo.value,
  }));
  return { opciones, dia, horas, unidades, motivo, elegidos, cargando: carga.cargando };
}
