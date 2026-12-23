import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { apiPlantaciones, type Plantacion } from '../../servicios/plantaciones.api';
import { usarCatalogosDeCultivos } from './usar-catalogos-de-cultivos';

/** Lo que el formulario ya eligió y de lo que dependen las listas de abajo. */
export interface EleccionDeSiembra {
  localidadId: string | null;
  cultivoId: string | null;
}

/** Una lista que se vuelve a pedir cuando cambia lo que la acota; sin acotar, queda vacía. Si falla, avisa. */
function usarListaDependiente<Clave, Registro>(
  clave: () => Clave | null,
  cargar: (clave: Clave) => Promise<Registro[]>,
  siFalla: string,
): Ref<Registro[]> {
  const avisos = usarAvisos();
  const lista = ref([]) as Ref<Registro[]>;
  watch(
    clave,
    async (nueva) => {
      if (nueva === null) {
        lista.value = [];
        return;
      }
      try {
        lista.value = await cargar(nueva);
      } catch (error) {
        lista.value = [];
        avisos.error(error instanceof Error ? error.message : siFalla);
      }
    },
    { immediate: true },
  );
  return lista;
}

/**
 * Lo que se puede elegir al registrar una siembra: localidades y cultivos al abrir; las parcelas de la localidad
 * elegida y las variedades del cultivo elegido, de la misma respuesta.
 */
export function usarReferenciasDeSiembra(eleccion: Ref<EleccionDeSiembra>) {
  const catalogos = usarCatalogosDeCultivos();
  return {
    catalogos,
    localidades: computed(() => catalogos.value.localidades),
    cultivos: computed(() => catalogos.value.cultivos),
    parcelas: computed(() => catalogos.value.parcelas.filter((p) => p.localidadId === eleccion.value.localidadId)),
    variedades: computed(() => catalogos.value.variedades.filter((v) => v.cultivoId === eleccion.value.cultivoId)),
  };
}

/** Lo propio del ciclo: los destinos, las plantaciones del cultivo en la localidad y los ciclos de la localidad. */
export function usarReferenciasDeCiclo(eleccion: Ref<EleccionDeSiembra>) {
  const { catalogos, ...deSiembra } = usarReferenciasDeSiembra(eleccion);
  return {
    ...deSiembra,
    catalogos,
    destinos: computed(() => catalogos.value.destinos),
    plantaciones: usarListaDependiente<EleccionDeSiembra, Plantacion>(
      () => (eleccion.value.localidadId && eleccion.value.cultivoId ? { ...eleccion.value } : null),
      (filtros) => apiPlantaciones.listar(filtros),
      'No se pudieron cargar las plantaciones.',
    ),
    ciclos: usarListaDependiente<string, Ciclo>(
      () => eleccion.value.localidadId,
      (id) => apiCiclos.listar({ localidadId: id }),
      'No se pudieron cargar los ciclos de la localidad.',
    ),
  };
}
