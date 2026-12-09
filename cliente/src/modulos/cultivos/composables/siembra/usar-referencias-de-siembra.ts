import { onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { apiCultivos, type Cultivo } from '../../servicios/cultivos.api';
import { apiDestinos, type Destino } from '../../servicios/destinos.api';
import { apiPlantaciones, type Plantacion } from '../../servicios/plantaciones.api';
import {
  apiReferenciasDeSiembra,
  type LocalidadParaElegir,
  type ParcelaParaSembrar,
} from '../../servicios/referencias-de-siembra.api';
import { apiVariedades, type Variedad } from '../../servicios/variedades.api';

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

/** Una lista que se pide una vez al abrir la pantalla. */
function usarListaUnica<Registro>(cargar: () => Promise<Registro[]>, siFalla: string): Ref<Registro[]> {
  const avisos = usarAvisos();
  const lista = ref([]) as Ref<Registro[]>;
  onMounted(async () => {
    try {
      lista.value = await cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : siFalla);
    }
  });
  return lista;
}

/**
 * Lo que se puede elegir al registrar una siembra: localidades y cultivos al abrir; las parcelas de la localidad
 * elegida y las variedades del cultivo elegido.
 */
export function usarReferenciasDeSiembra(eleccion: Ref<EleccionDeSiembra>) {
  return {
    localidades: usarListaUnica<LocalidadParaElegir>(
      () => apiReferenciasDeSiembra.localidades(),
      'No se pudieron cargar las localidades.',
    ),
    cultivos: usarListaUnica<Cultivo>(() => apiCultivos.listar(), 'No se pudieron cargar los cultivos.'),
    parcelas: usarListaDependiente<string, ParcelaParaSembrar>(
      () => eleccion.value.localidadId,
      (id) => apiReferenciasDeSiembra.parcelasDe(id),
      'No se pudieron cargar las parcelas de la localidad.',
    ),
    variedades: usarListaDependiente<string, Variedad>(
      () => eleccion.value.cultivoId,
      (id) => apiVariedades.listar(id),
      'No se pudieron cargar las variedades del cultivo.',
    ),
  };
}

/** Lo propio del ciclo: los destinos, las plantaciones del cultivo en la localidad y los ciclos de la localidad. */
export function usarReferenciasDeCiclo(eleccion: Ref<EleccionDeSiembra>) {
  return {
    ...usarReferenciasDeSiembra(eleccion),
    destinos: usarListaUnica<Destino>(() => apiDestinos.listar(), 'No se pudieron cargar los destinos.'),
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
