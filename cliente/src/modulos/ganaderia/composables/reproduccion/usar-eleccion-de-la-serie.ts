import { computed, type Ref } from 'vue';
import type { Jornada } from '../../servicios/jornadas.api';
import type { AnimalParaPesar } from '../pesos/captura-de-manga';
import { usarEleccionPorArete } from '../pesos/usar-captura-de-manga';
import { usarSugerenciasDeManga } from '../pesos/usar-sugerencias-de-manga';
import type { ActividadDeManga } from './actividades-de-manga';
import {
  puedeSerHembra,
  usarCriasDeLaManga,
  usarCriasOfrecidas,
  type AnimalDeLaSerie,
  type usarAnimalDeLaSerie,
} from './usar-animal-de-la-serie';

/** Lo que cambia según cómo se elige al animal en la actividad de la manga. */
interface ContextoDeEleccion {
  deLista: Ref<boolean>;
  animalesDelLote: Ref<AnimalParaPesar[] | null>;
  yaHecho: (id: string) => boolean;
  actividad: Ref<ActividadDeManga | null>;
}

/** Cómo se busca al animal: escribiendo el arete de una hembra, o tocando una cría de la lista de la finca. */
export function usarEleccionDeLaSerie(
  turno: ReturnType<typeof usarAnimalDeLaSerie>,
  jornada: Ref<Jornada | null>,
  contexto: ContextoDeEleccion,
) {
  const { deLista, animalesDelLote, yaHecho, actividad } = contexto;
  const crias = usarCriasDeLaManga(jornada, () => deLista.value);
  const sugerencias = usarSugerenciasDeManga(turno.texto, {
    localidadId: () => jornada.value?.localidadId,
    animalesDelLote: () => animalesDelLote.value,
    activa: () => !deLista.value,
  });
  const hembras = computed(() => (sugerencias.coincidencias.value as AnimalDeLaSerie[]).filter(puedeSerHembra));
  const coincidencias = { buscarYa: sugerencias.buscarYa, coincidencias: hembras };

  return {
    candidatos: computed(() => hembras.value.slice(0, 8)),
    ...usarEleccionPorArete(turno, coincidencias, () => animalesDelLote.value),
    crias: usarCriasOfrecidas(crias.crias, {
      texto: turno.texto,
      yaHecho,
      soloSinArete: () => actividad.value === 'aretear',
    }),
  };
}
