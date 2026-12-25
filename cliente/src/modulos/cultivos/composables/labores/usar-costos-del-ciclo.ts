import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiLabores, type CostosDelCiclo } from '../../servicios/labores.api';
import { totalesPorOrigen } from './costos-del-ciclo';
import { usarAvisosOcultos } from './usar-avisos-ocultos';

const SIN_COSTOS = (cicloId: string): CostosDelCiclo => ({
  cicloId,
  costoReal: '0.00',
  pasoABodega: '0.00',
  quedaEnElCiclo: '0.00',
  filas: [],
});

/** El auxiliar de costos de un ciclo: su costo real, lo que suma cada origen y el detalle. Solo para quien ve costos. */
export function usarCostosDelCiclo(cicloId: string) {
  const {
    datos: costos,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiLabores.costosDelCiclo(cicloId), SIN_COSTOS(cicloId), 'No se pudieron cargar los costos.');
  const avisos = usarAvisosOcultos(
    cicloId,
    computed(() => costos.value.avisos ?? []),
  );
  return { costos, cargando, fallo, cargar, avisos, totales: computed(() => totalesPorOrigen(costos.value.filas)) };
}
