import { computed, onMounted, reactive, watch } from 'vue';
import { apiDiferencial, type ListaPorRevisar } from '../../servicios/diferencial.api';
import { cargadorDeConsulta, estadoDeConsultaNuevo } from '../cargador-de-consulta';
import { errorDelRango, filtrosPorOmision, rangoDeLaConsulta } from './filtros-por-revisar';

/** La lista «Operaciones por revisar»: al abrir pide los últimos 90 días y vuelve a pedir al cambiar el rango. */
export function usarPorRevisar() {
  const filtros = reactive(filtrosPorOmision());
  const estado = estadoDeConsultaNuevo<ListaPorRevisar>();
  const cargar = cargadorDeConsulta(filtros, estado, {
    errorDelFiltro: errorDelRango,
    pedir: (f) => apiDiferencial.porRevisar(rangoDeLaConsulta(f)),
    mensajeDeFallo: 'No se pudo cargar la lista de operaciones por revisar.',
  });

  onMounted(cargar);
  watch(filtros, () => void cargar());

  return {
    filtros,
    lista: estado.datos,
    cargando: estado.cargando,
    errorDeConsulta: estado.errorDeConsulta,
    errorDelRango: computed(() => errorDelRango(filtros)),
    reintentar: cargar,
  };
}
