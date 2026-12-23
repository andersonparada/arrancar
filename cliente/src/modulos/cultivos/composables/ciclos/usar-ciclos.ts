import { watch } from 'vue';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo, type EstadoDeCiclo } from '../../servicios/ciclos.api';
import { usarAvisoDeGanado } from '../destinos/usar-aviso-de-ganado';
import { usarFiltrosDeSiembras } from '../siembra/usar-filtros-de-siembras';

const SIN_REGISTROS: Ciclo[] = [];

/** Los ciclos de la empresa: la lista con sus filtros (localidad y estado) y el Excel. */
export function usarCiclos() {
  const filtrado = usarFiltrosDeSiembras<EstadoDeCiclo>();
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiCiclos.listar(filtrado.filtros), SIN_REGISTROS, 'No se pudieron cargar los ciclos.');
  watch(filtrado.filtros, () => void cargar());
  usarAvisoDeGanado();

  return { ...filtrado, registros, cargando, intercambio: usarIntercambio(apiCiclos.intercambio, cargar) };
}
