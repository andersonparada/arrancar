import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAplicaciones, type AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';

/** La lista «En retiro»: los animales cuya leche o carne todavía no se puede entregar ni vender, con filtros. */
export function usarEnRetiro() {
  const filtro = reactive<{ clase: 'leche' | 'carne' | null; localidadId: string | null }>({
    clase: null,
    localidadId: null,
  });
  const catalogos = usarCatalogos(['ganaderia.animales.ver', 'ganaderia.jornadas.crear']);
  const {
    datos: registros,
    cargando,
    fallo,
    cargar,
  } = usarCarga(
    () => apiAplicaciones.enRetiro({ clase: filtro.clase ?? undefined, localidadId: filtro.localidadId ?? undefined }),
    [] as AnimalEnRetiro[],
    'No se pudo cargar la lista de animales en retiro.',
  );
  watch(filtro, cargar);

  const fincas = computed(() =>
    catalogos.fincas.value.map((opcion) => (opcion.valor === null ? { ...opcion, texto: 'Todas las fincas' } : opcion)),
  );
  const nombreDeFinca = (localidadId: string): string =>
    fincas.value.find((opcion) => opcion.valor === localidadId)?.texto ?? 'Finca sin nombre';

  return { filtro, registros, cargando, fallo, fincas, nombreDeFinca };
}
