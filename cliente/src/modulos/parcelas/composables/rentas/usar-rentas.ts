import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRentas, type CuotaDeLaLista } from '../../servicios/rentas.api';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';
import {
  agruparPorMes,
  consultaDeRentas,
  FILTROS_DE_RENTAS_INICIALES,
  hayFiltrosDeRentas,
  localidadesDeLasCuotas,
  type FiltrosDeRentas,
} from './edicion-de-rentas';
import { usarAccionesDeCuotas } from './usar-acciones-de-cuotas';

const SIN_CUOTAS: CuotaDeLaLista[] = [];

/** Lista de rentas de toda la empresa, con filtros, agrupada por mes y con las acciones de marcar, omitir y desmarcar. */
export function usarRentas() {
  const filtros = ref<FiltrosDeRentas>({ ...FILTROS_DE_RENTAS_INICIALES });
  const localidadesConocidas = ref<{ id: string; nombre: string }[]>([]);
  const hoy = ref(hoyEnIso());
  async function traer(): Promise<CuotaDeLaLista[]> {
    hoy.value = hoyEnIso();
    const cuotas = await apiRentas.listar(consultaDeRentas(filtros.value, hoy.value));
    if (!filtros.value.localidadId) localidadesConocidas.value = localidadesDeLasCuotas(cuotas);
    return cuotas;
  }
  const carga = usarCarga(traer, SIN_CUOTAS, 'No se pudieron cargar las rentas.');
  watch(filtros, carga.cargar, { deep: true });

  return {
    filtros,
    hoy,
    cargando: carga.cargando,
    localidadesConocidas,
    grupos: computed(() => agruparPorMes(carga.datos.value)),
    hayFiltros: computed(() => hayFiltrosDeRentas(filtros.value)),
    limpiarFiltros: () => (filtros.value = { ...FILTROS_DE_RENTAS_INICIALES }),
    ...usarAccionesDeCuotas(carga.cargar),
  };
}

/** El calendario de un contrato: todas sus cuotas (en cualquier estado), con las mismas acciones. */
export function usarCalendarioDelContrato(contratoId: string) {
  const hoy = ref(hoyEnIso());
  const carga = usarCarga(() => apiRentas.listar({ contratoId }), SIN_CUOTAS, 'No se pudo cargar el calendario.');
  return {
    hoy,
    cargando: carga.cargando,
    cuotas: carga.datos,
    grupos: computed(() => agruparPorMes(carga.datos.value)),
    ...usarAccionesDeCuotas(carga.cargar),
  };
}
