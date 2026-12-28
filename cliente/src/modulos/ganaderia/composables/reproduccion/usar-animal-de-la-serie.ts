import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAnimales, type Animal, type Sexo } from '../../servicios/animales.api';
import type { Jornada } from '../../servicios/jornadas.api';
import { claveNueva, rotuloDeAnimalEnManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { categoriasDeCriaABuscar } from './crias';
import type { HembraElegida } from './edicion-de-servicio';
import { rotuloDeCria } from './filas-de-pendientes';

/** Un animal de la serie: lo mínimo para nombrarlo, y si se sabe, su sexo y su madre. */
export interface AnimalDeLaSerie extends AnimalParaPesar {
  sexo?: Sexo;
  madreArete?: string | null;
}

const textoDeYaHecho = (animal: AnimalDeLaSerie): string =>
  `${rotuloDeAnimalEnManga(animal)} ya tiene su registro en esta manga. Para cambiarlo, toque «Deshacer» en la lista o corríjalo en su ficha.`;

const MAXIMO_DE_CRIAS_A_OFRECER = 30;

/** Lo escrito, el animal elegido y el aviso; si se cambia lo escrito, el animal deja de estar elegido. */
function usarCampoDeLaSerie(rotulo: (animal: AnimalDeLaSerie) => string) {
  const texto = ref('');
  const elegido = ref<AnimalDeLaSerie | null>(null);
  const aviso = ref('');

  watch(texto, (escrito) => {
    aviso.value = '';
    if (elegido.value && escrito !== rotulo(elegido.value)) elegido.value = null;
  });

  function limpiar(): void {
    elegido.value = null;
    texto.value = '';
    aviso.value = '';
  }

  return { texto, elegido, aviso, limpiar };
}

/**
 * El animal que se está atendiendo: lo escrito, el elegido y el aviso de por qué no se pudo elegir. Cada elección trae su
 * propia clave de captura, que no cambia mientras se reintenta guardar.
 */
export function usarAnimalDeLaSerie(
  rotulo: (animal: AnimalDeLaSerie) => string,
  yaHecho: (id: string) => boolean,
  noSePuede: (animal: AnimalDeLaSerie) => string | null = () => null,
) {
  const campo = usarCampoDeLaSerie(rotulo);
  let clave = claveNueva();

  function elegir(animal: AnimalDeLaSerie): boolean {
    const motivo = noSePuede(animal) ?? (yaHecho(animal.id) ? textoDeYaHecho(animal) : null);
    if (motivo) {
      campo.aviso.value = motivo;
      return false;
    }
    campo.elegido.value = animal;
    campo.texto.value = rotulo(animal);
    clave = claveNueva();
    return true;
  }

  function elegidoConRotulo(): HembraElegida | null {
    const animal = campo.elegido.value;
    return animal ? { id: animal.id, rotulo: rotulo(animal), especie: animal.especie } : null;
  }

  return { ...campo, elegir, elegidoConRotulo, clave: () => clave };
}

/** Si el animal puede ser una hembra: sin sexo conocido (los del lote) se acepta y el servidor decide. */
export const puedeSerHembra = (animal: AnimalDeLaSerie): boolean => animal.sexo !== 'macho';

/** Las crías en hato de la finca de la jornada (y del lote, si lo hay). */
async function criasDeLaJornada(jornada: Jornada, categorias: string[]): Promise<Animal[]> {
  const listas = await Promise.all(
    categorias.map((categoria) =>
      apiAnimales.listar({
        categoria,
        localidadId: jornada.localidadId,
        loteId: jornada.loteId ?? undefined,
        limite: 1000,
      }),
    ),
  );
  return listas.flat().filter((animal) => animal.estado === 'en_hato');
}

/**
 * Las crías de la finca de la manga (y del lote, si lo hay) para tocarlas en una lista, sin escribir su arete. Solo se
 * piden cuando la actividad lo necesita.
 */
export function usarCriasDeLaManga(jornada: Ref<Jornada | null>, necesita: () => boolean) {
  const crias = ref<Animal[]>([]);
  const especies = usarEspeciesHabilitadas();

  async function cargar(actual: Jornada): Promise<void> {
    try {
      crias.value = await criasDeLaJornada(actual, categoriasDeCriaABuscar(especies.value));
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron cargar las crías de la finca.');
    }
  }

  watch([jornada, necesita], ([actual, pide]) => void (actual && pide && cargar(actual)), { immediate: true });
  return { crias };
}

/** Las crías que se ofrecen: las que cumplen lo escrito y no tienen ya su registro, las más grandes primero. */
export function criasQueSeOfrecen(
  crias: Animal[],
  filtro: { texto: string; yaHecho: (id: string) => boolean; soloSinArete: boolean },
): Animal[] {
  const buscado = filtro.texto.trim().toLowerCase();
  const antiguedad = (cria: Animal): string => cria.fechaDeNacimiento ?? '9999-12-31';
  return crias
    .filter((cria) => !filtro.yaHecho(cria.id) && (!filtro.soloSinArete || !cria.arete))
    .filter((cria) => !buscado || rotuloDeCria(cria).toLowerCase().includes(buscado))
    .sort((a, b) => antiguedad(a).localeCompare(antiguedad(b)))
    .slice(0, MAXIMO_DE_CRIAS_A_OFRECER);
}

/** La lista de crías ya filtrada, como valor calculado. */
export function usarCriasOfrecidas(
  crias: Ref<Animal[]>,
  filtro: { texto: Ref<string>; yaHecho: (id: string) => boolean; soloSinArete: () => boolean },
) {
  return computed(() =>
    criasQueSeOfrecen(crias.value, {
      texto: filtro.texto.value,
      yaHecho: filtro.yaHecho,
      soloSinArete: filtro.soloSinArete(),
    }),
  );
}
