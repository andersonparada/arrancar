import { computed, ref, watch, type Ref } from 'vue';
import type { Conciliacion, CuotaConMarca } from '../../servicios/conciliaciones.api';
import { conAlternado } from './marcas';

/** Los ids de las cuotas que llegaron marcadas del servidor. */
export function idsDeCuotasMarcadas(cuotas: readonly CuotaConMarca[]): Set<string> {
  return new Set(cuotas.filter((c) => c.marcada).map((c) => c.id));
}

/** Las cuotas con la marca que se ve en pantalla (la local, aún sin guardar). */
export function cuotasConMarca(cuotas: readonly CuotaConMarca[], marcadas: ReadonlySet<string>): CuotaConMarca[] {
  return cuotas.map((c) => ({ ...c, marcada: marcadas.has(c.id) }));
}

/** El estado local de qué cuotas están marcadas (solo una tarjeta tiene), antes de guardarlo; solo se edita en proceso. */
export function usarMarcadoDeCuotas(conciliacion: Ref<Conciliacion | null>) {
  const cuotasMarcadas = ref<Set<string>>(new Set());
  watch(
    conciliacion,
    (actual) => {
      if (actual) cuotasMarcadas.value = idsDeCuotasMarcadas(actual.cuotasCandidatas ?? []);
    },
    { immediate: true },
  );
  const cuotas = computed(() => cuotasConMarca(conciliacion.value?.cuotasCandidatas ?? [], cuotasMarcadas.value));

  function alternarCuota(cuotaId: string): void {
    if (conciliacion.value?.estado === 'en_proceso') cuotasMarcadas.value = conAlternado(cuotasMarcadas.value, cuotaId);
  }

  return { cuotasMarcadas, cuotas, alternarCuota };
}
