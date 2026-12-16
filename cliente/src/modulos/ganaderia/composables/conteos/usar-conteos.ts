import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { conOpcionTodas } from '../animales/opciones-de-animal';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { rangoAlReves } from '../salidas/filtros-de-salidas';
import { apiConteos, type EstadoDeConteo } from '../../servicios/conteos.api';

interface FiltroDeConteos {
  localidadId: string | null;
  estado: EstadoDeConteo | null;
  desde: string;
  hasta: string;
}

/** Lo que se manda al servidor: solo lo que se eligió. */
const consultaDe = (filtro: FiltroDeConteos) => ({
  localidadId: filtro.localidadId ?? undefined,
  estado: filtro.estado ?? undefined,
  desde: filtro.desde || undefined,
  hasta: filtro.hasta || undefined,
});

/** La lista de conteos: del más reciente al más antiguo, con filtro por finca, estado y fechas. */
export function usarConteos() {
  const filtro = reactive<FiltroDeConteos>({ localidadId: null, estado: null, desde: '', hasta: '' });
  const catalogos = usarCatalogos(['ganaderia.conteos.crear']);
  const {
    datos: conteos,
    cargando,
    cargar,
  } = usarCarga(() => apiConteos.listar(consultaDe(filtro)), [], 'No se pudieron cargar los conteos.');
  watch(filtro, cargar);

  return {
    filtro,
    conteos,
    cargando,
    fincas: computed(() => conOpcionTodas(catalogos.fincas.value, 'Todas las fincas')),
    fincasParaAbrir: catalogos.fincas,
    rangoAlReves: computed(() => rangoAlReves(filtro)),
    hayFiltros: computed(() => Boolean(filtro.localidadId || filtro.estado || filtro.desde || filtro.hasta)),
  };
}
