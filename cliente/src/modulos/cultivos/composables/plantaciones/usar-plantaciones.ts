import { watch } from 'vue';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPlantaciones, type EstadoDePlantacion, type Plantacion } from '../../servicios/plantaciones.api';
import { usarFiltrosDeSiembras } from '../siembra/usar-filtros-de-siembras';

const SIN_REGISTROS: Plantacion[] = [];

/** Las plantaciones de la empresa: la lista con sus filtros (localidad y estado) y el Excel. */
export function usarPlantaciones() {
  const filtrado = usarFiltrosDeSiembras<EstadoDePlantacion>();
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiPlantaciones.listar(filtrado.filtros),
    SIN_REGISTROS,
    'No se pudieron cargar las plantaciones.',
  );
  watch(filtrado.filtros, () => void cargar());

  return { ...filtrado, registros, cargando, intercambio: usarIntercambio(apiPlantaciones.intercambio, cargar) };
}
