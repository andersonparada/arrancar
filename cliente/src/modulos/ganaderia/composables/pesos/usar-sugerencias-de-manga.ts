import { computed, ref, type Ref } from 'vue';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiAnimales } from '../../servicios/animales.api';
import { animalesQueCoinciden, type AnimalParaPesar } from './captura-de-manga';

const MAXIMO_DE_SUGERENCIAS = 8;

/** Trae del servidor los animales de la finca que coinciden con lo escrito (la manga sin lote). */
function usarBusquedaEnElServidor(texto: Ref<string>, localidadId: () => string | undefined, activa: () => boolean) {
  const encontrados = ref<AnimalParaPesar[]>([]);
  let ultima = 0;

  async function buscar(): Promise<void> {
    const busqueda = ++ultima;
    const escrito = texto.value.trim();
    if (!activa() || !escrito) {
      encontrados.value = [];
      return;
    }
    try {
      const animales = await apiAnimales.listar({ texto: escrito, localidadId: localidadId(), limite: 20 });
      if (busqueda === ultima) encontrados.value = animales.filter((animal) => animal.estado === 'en_hato');
    } catch {
      if (busqueda === ultima) encontrados.value = [];
    }
  }

  alDejarDeEscribir(texto, buscar);
  return { encontrados, buscar };
}

/**
 * Los animales que se ofrecen mientras se escribe el arete: con lote, los del lote (sin llamar al servidor); sin lote,
 * los de la finca que busca el servidor. `coincidencias` son todos los que cumplen lo escrito y `candidatos` los primeros
 * que se muestran.
 */
export function usarSugerenciasDeManga(
  texto: Ref<string>,
  contexto: {
    localidadId: () => string | undefined;
    animalesDelLote: () => AnimalParaPesar[] | null;
    /** Si es falso no se busca nada en el servidor (la actividad elige de una lista). */
    activa?: () => boolean;
  },
) {
  const servidor = usarBusquedaEnElServidor(
    texto,
    contexto.localidadId,
    () => (contexto.activa?.() ?? true) && contexto.animalesDelLote() === null,
  );
  const coincidencias = computed<AnimalParaPesar[]>(() => {
    const delLote = contexto.animalesDelLote();
    if (delLote) return animalesQueCoinciden(delLote, texto.value, delLote.length);
    return texto.value.trim() ? servidor.encontrados.value : [];
  });
  return {
    coincidencias,
    candidatos: computed(() => coincidencias.value.slice(0, MAXIMO_DE_SUGERENCIAS)),
    buscarYa: servidor.buscar,
  };
}
