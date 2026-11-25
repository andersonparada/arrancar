import { computed, ref, watch, type Ref } from 'vue';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiContratos, type Contrato } from '../../servicios/contratos.api';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';
import {
  consultaDeLaLista,
  filtrosIniciales,
  hayFiltrosPuestos,
  type FiltrosDeLaListaDeContratos,
} from './filtros-de-contratos';

/** Las localidades que se ven en la lista sin acotar, por nombre: así el filtro no pide permisos de Empresas. */
const localidadesDe = (contratos: Contrato[]) =>
  [...new Map(contratos.map(({ localidadId, localidadNombre }) => [localidadId, localidadNombre]))]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Trae la lista con los filtros puestos; las localidades del filtro salen de la primera lista sin acotar. */
function usarListaCargada(filtros: Ref<FiltrosDeLaListaDeContratos>) {
  const localidadesConocidas = ref<{ id: string; nombre: string }[]>([]);
  const carga = usarCarga(
    async () => {
      const contratos = await apiContratos.listar(consultaDeLaLista(filtros.value, hoyEnIso()));
      if (!filtros.value.localidadId && localidadesConocidas.value.length === 0) {
        localidadesConocidas.value = localidadesDe(contratos);
      }
      return contratos;
    },
    [] as Contrato[],
    'No se pudieron cargar los contratos.',
  );
  watch(() => {
    const { localidadId, lado, clase, estado, porVencer } = filtros.value;
    return [localidadId, lado, clase, estado, porVencer];
  }, carga.cargar);
  alDejarDeEscribir(() => filtros.value.texto, carga.cargar);
  return { carga, localidadesConocidas };
}

/** La lista de contratos con sus filtros y el Excel. */
export function usarContratos() {
  const filtros = ref<FiltrosDeLaListaDeContratos>(filtrosIniciales());
  const { carga, localidadesConocidas } = usarListaCargada(filtros);

  return {
    filtros,
    contratos: carga.datos,
    cargando: carga.cargando,
    localidadesConocidas,
    hayFiltros: computed(() => hayFiltrosPuestos(filtros.value)),
    intercambio: usarIntercambio(apiContratos.intercambio, carga.cargar),
    limpiarFiltros: () => (filtros.value = filtrosIniciales()),
  };
}
