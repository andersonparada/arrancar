import { onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiConstancias, type ConstanciaRecibida } from '../../servicios/constancias.api';
import {
  consultaDeConstancias,
  filtrosDeConstanciasIniciales,
  type FiltrosDeConstancias,
} from './datos-de-constancias';

/** Pide la lista; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(filtros: FiltrosDeConstancias) {
  const constancias = ref<ConstanciaRecibida[]>([]);
  const cargando = ref(true);
  let ultima = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const lista = await apiConstancias.listar(consultaDeConstancias(filtros));
      if (peticion === ultima) constancias.value = lista;
    } catch (error) {
      if (peticion !== ultima) return;
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron cargar las constancias.');
    }
    if (peticion === ultima) cargando.value = false;
  }

  return { constancias, cargando, cargar };
}

/** La lista de constancias con sus filtros; recarga al cambiarlos. */
export function usarListaDeConstancias() {
  const filtros = reactive<FiltrosDeConstancias>(filtrosDeConstanciasIniciales());
  const { constancias, cargando, cargar } = usarPeticion(filtros);
  watch(filtros, () => void cargar());
  onMounted(cargar);
  const quitarFiltros = () => Object.assign(filtros, filtrosDeConstanciasIniciales());
  return { filtros, constancias, cargando, recargar: cargar, quitarFiltros };
}
