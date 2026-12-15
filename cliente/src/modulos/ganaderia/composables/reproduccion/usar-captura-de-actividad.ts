import { computed, ref, type Ref } from 'vue';
import type { Jornada } from '../../servicios/jornadas.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { rotuloDeAnimalEnManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import { eligeDeUnaLista, esActividadDeManga, type ActividadDeManga } from './actividades-de-manga';
import { edicionDeActividadNueva } from './captura-de-actividad';
import { motivoParaNoElegir } from './pendientes-de-la-manga';
import { rotuloDeCria } from './filas-de-pendientes';
import { usarAnimalDeLaSerie, type AnimalDeLaSerie } from './usar-animal-de-la-serie';
import { usarEleccionDeLaSerie } from './usar-eleccion-de-la-serie';
import { usarGuardadoDeLaSerie, type DetalleDeLaSerie } from './usar-guardado-de-la-serie';
import { usarHechosDeLaManga } from './usar-hechos-de-la-manga';

/** La actividad de la jornada abierta (si esta pantalla sabe capturarla) y si el animal se elige de una lista. */
function usarActividadDeLaJornada(jornada: Ref<Jornada | null>) {
  const actividad = computed<ActividadDeManga | null>(() => {
    const actual = jornada.value?.actividad;
    return actual && esActividadDeManga(actual) ? actual : null;
  });
  return { actividad, deLista: computed(() => !!actividad.value && eligeDeUnaLista(actividad.value)) };
}

/** Lo que la jornada abierta aporta a cada registro: su fecha, su id, quién la hace y la unidad de peso. */
function usarDetalleDeLaJornada(jornada: Ref<Jornada | null>) {
  const unidad = usarUnidadDePeso();
  return (): DetalleDeLaSerie => ({
    fecha: jornada.value?.fecha ?? '',
    jornadaId: jornada.value?.id ?? '',
    responsable: jornada.value?.responsable ?? '',
    unidad: unidad.unidad.value,
  });
}

/**
 * La captura en serie de servicios, palpación, destete y arete: elegir al animal (escribiendo su arete o tocando la
 * lista de crías), llenar lo de la actividad y «Siguiente». Cada registro se guarda al momento y queda en la lista.
 */
export function usarCapturaDeActividad(jornada: Ref<Jornada | null>, animalesDelLote: Ref<AnimalParaPesar[] | null>) {
  const lista = usarHechosDeLaManga();
  const edicion = ref(edicionDeActividadNueva());
  const { actividad, deLista } = usarActividadDeLaJornada(jornada);
  const yaHecho = (id: string): boolean => lista.hechos.value.some((hecho) => hecho.animalId === id);
  const rotulo = (animal: AnimalDeLaSerie): string =>
    deLista.value ? rotuloDeCria(animal) : rotuloDeAnimalEnManga(animal);
  const turno = usarAnimalDeLaSerie(rotulo, yaHecho, (animal) => motivoParaNoElegir(actividad.value, animal));
  const detalle = usarDetalleDeLaJornada(jornada);
  const guardado = usarGuardadoDeLaSerie({ actividad, edicion, turno, lista, detalle });
  const eleccion = usarEleccionDeLaSerie(turno, jornada, { deLista, animalesDelLote, yaHecho, actividad });

  return {
    ...turno,
    ...guardado,
    ...eleccion,
    ...lista,
    actividad,
    deLista,
    edicion,
    recuperar: (jornadaId: string) =>
      actividad.value ? lista.recuperar(actividad.value, jornadaId) : Promise.resolve(),
    limpiarHechos: lista.limpiar,
  };
}
