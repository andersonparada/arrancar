import { computed, ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAnimales, type Animal } from '../../servicios/animales.api';
import { apiConteos, type CorteDelSistema, type FichaDeConteo } from '../../servicios/conteos.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { animalExacto, lineasDeLosVistos, sePuedenArmarLasCuentas, type AnimalVisto } from './manga-de-conteo';
import { alcanceDe } from './alcance-de-conteo';
import { usarAnimalesVistos } from './usar-animales-vistos';
import { usarLlamada } from './usar-llamada';

const MAXIMO_DE_CANDIDATOS = 8;
const NO_HAY =
  'No hay un animal con ese arete en esta finca. Revise lo escrito; si es de otra finca, trasládelo antes de contarlo, y si es nuevo, regístrelo como alta.';

/** Los animales del hato de la finca que coinciden con lo escrito. */
async function buscarEnLaFinca(texto: string, localidadId: string | undefined): Promise<Animal[]> {
  const encontrados = await apiAnimales.listar({ texto, localidadId, limite: MAXIMO_DE_CANDIDATOS });
  return encontrados.filter((animal) => animal.estado === 'en_hato');
}

/** La búsqueda sin excepciones: o los animales, o el aviso de por qué no hay. */
async function buscarSinFallar(texto: string, localidadId: string | undefined) {
  try {
    const animales = await buscarEnLaFinca(texto, localidadId);
    return { animales, aviso: animales.length ? '' : NO_HAY };
  } catch (error) {
    return { animales: [], aviso: error instanceof Error ? error.message : 'No se pudo buscar el animal.' };
  }
}

/** Buscar por arete, DIIO o nombre en la finca del conteo; una respuesta lenta no pisa a una búsqueda más nueva. */
function usarBusqueda(localidadId: () => string | undefined) {
  const candidatos = ref<Animal[]>([]);
  const buscando = ref(false);
  const aviso = ref('');
  let ultima = 0;

  async function buscar(texto: string): Promise<Animal[]> {
    const busqueda = ++ultima;
    buscando.value = true;
    const resultado = await buscarSinFallar(texto.trim(), localidadId());
    if (busqueda !== ultima) return [];
    candidatos.value = resultado.animales;
    aviso.value = resultado.aviso;
    buscando.value = false;
    return resultado.animales;
  }

  const limpiar = (): void => {
    candidatos.value = [];
    aviso.value = '';
  };
  return { candidatos, buscando, aviso, buscar, limpiar };
}

/** Terminar la Manga: armar las cuentas por categoría con lo visto y guardarlas. */
function usarTerminado(ficha: Ref<FichaDeConteo | null>, cortes: Ref<CorteDelSistema[]>) {
  const { enviando, llamar } = usarLlamada();
  const porPotrero = ref(false);
  // Arranca como se abrió el conteo; anotar animales no pisa lo que el operador cambie aquí.
  watch(
    () => ficha.value?.alcance,
    (alcance) => (porPotrero.value = alcance === 'potrero'),
  );

  async function guardarCuentas(vistos: readonly AnimalVisto[]): Promise<boolean> {
    const actual = ficha.value;
    if (!actual) return false;
    const lineas = lineasDeLosVistos(vistos, porPotrero.value, cortes.value);
    const guardada = await llamar(() => apiConteos.registrarLineas(actual.id, alcanceDe(porPotrero.value), lineas));
    if (!guardada) return false;
    ficha.value = guardada;
    usarAvisos().exito('Las cuentas por categoría quedaron guardadas.');
    return true;
  }

  return { porPotrero, guardandoCuentas: enviando, guardarCuentas };
}

/** Contando o terminando, y a dónde se va al salir (la ficha del conteo). */
function usarFase(conteoId: string) {
  const router = useRouter();
  const fase = ref<'contando' | 'terminando'>('contando');
  const irALaFicha = () => router.push({ name: 'ganaderia.conteos.ficha', params: { conteoId } });
  return {
    fase,
    irALaFicha,
    terminar: () => (fase.value = 'terminando'),
    seguirContando: () => (fase.value = 'contando'),
  };
}

/** Los animales vistos, la búsqueda y lo que se escribe: el paso de contar. */
function usarConteoPorArete(conteoId: string, ficha: Ref<FichaDeConteo | null>) {
  const texto = ref('');
  const busqueda = usarBusqueda(() => ficha.value?.localidadId);
  const vistos = usarAnimalesVistos(conteoId, ficha, (nueva) => (ficha.value = nueva));

  async function elegir(animal: Animal): Promise<void> {
    if (!(await vistos.anotar(animal))) return;
    texto.value = '';
    busqueda.limpiar();
  }

  async function alIntro(): Promise<void> {
    const escrito = texto.value.trim();
    if (!escrito || vistos.enviando.value) return;
    const elegido = animalExacto(await busqueda.buscar(escrito), escrito);
    if (elegido) await elegir(elegido);
  }

  return { texto, busqueda, vistos, elegir, alIntro };
}

/** Lo que se arma con los animales vistos al terminar: las cuentas por categoría y si se pueden guardar solas. */
function usarCuentas(
  ficha: Ref<FichaDeConteo | null>,
  vistos: ReturnType<typeof usarAnimalesVistos>,
  porPotrero: Ref<boolean>,
) {
  const potreros = usarCatalogos(['ganaderia.conteos.crear']).potreros;
  return {
    lineas: computed(() => lineasDeLosVistos(vistos.vistos.value, porPotrero.value, vistos.cortesDelSistema.value)),
    nombresDePotreros: computed(() => Object.fromEntries(potreros.value.map((p) => [p.id, p.nombre]))),
    sePuedeCerrarDesdeAqui: computed(() =>
      sePuedenArmarLasCuentas(vistos.vistos.value.length, ficha.value?.animalesContados ?? 0),
    ),
  };
}

/**
 * La Manga de conteo: se escribe el arete, Intro, y el animal queda contado. Al terminar, si todo lo visto es de esta
 * sesión, se arman las cuentas por categoría solas para poder cerrar el conteo.
 */
export function usarMangaDeConteo(conteoId: string) {
  const { datos: ficha, cargando } = usarCarga<FichaDeConteo | null>(
    () => apiConteos.obtener(conteoId),
    null,
    'No se pudo cargar el conteo.',
  );
  const conteo = usarConteoPorArete(conteoId, ficha);
  const terminado = usarTerminado(ficha, conteo.vistos.cortesDelSistema);
  const fase = usarFase(conteoId);
  const cuentas = usarCuentas(ficha, conteo.vistos, terminado.porPotrero);

  async function guardarCuentas(): Promise<void> {
    if (await terminado.guardarCuentas(conteo.vistos.vistos.value)) await fase.irALaFicha();
  }

  const abierto = computed(() => ficha.value?.estado === 'abierto');
  return { ...conteo, ...fase, ...cuentas, ficha, cargando, terminado, guardarCuentas, abierto };
}
