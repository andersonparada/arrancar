import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { Animal } from '../../servicios/animales.api';
import {
  apiConteos,
  type CorteDelSistema,
  type FaltanteDelConteo,
  type FichaDeConteo,
} from '../../servicios/conteos.api';
import { rotuloDeAnimalEnManga } from '../pesos/captura-de-manga';
import { avisoDeAnotado, type AnimalVisto } from './manga-de-conteo';
import { usarLlamada } from './usar-llamada';

const comoVisto = (animal: Animal): AnimalVisto => ({
  id: animal.id,
  arete: animal.arete,
  diio: animal.diio,
  nombre: animal.nombre,
  especie: animal.especie,
  categoria: animal.categoria,
  propiedad: animal.propiedad,
  parcelaId: animal.parcelaId,
});

const delServidor = ({ animalId, ...resto }: FaltanteDelConteo): AnimalVisto => ({ id: animalId, ...resto });

type AlCambiar = (ficha: FichaDeConteo) => void;

/** Pone al animal de primero entre los vistos; dice si ya estaba. */
function recordar(vistos: AnimalVisto[], animal: Animal): boolean {
  const estaba = vistos.some((v) => v.id === animal.id);
  if (!estaba) vistos.unshift(comoVisto(animal));
  return estaba;
}

/** Trae los vistos de antes y los cortes del hato; lo anotado en esta sesión mientras llegaban no se pierde. */
function usarVistosDeAntes(conteoId: string, vistos: Ref<AnimalVisto[]>) {
  const cortesDelSistema = ref<CorteDelSistema[]>([]);
  const { cargando: recuperando } = usarCarga(
    async () => {
      const previos = await apiConteos.animalesVistos(conteoId);
      const nuevos = vistos.value.filter((v) => !previos.vistos.some((p) => p.animalId === v.id));
      vistos.value = [...nuevos, ...previos.vistos.map(delServidor)];
      cortesDelSistema.value = previos.cortesDelSistema;
    },
    undefined,
    'No se pudieron traer los animales ya contados.',
  );
  return { cortesDelSistema, recuperando };
}

/**
 * Anotar y quitar animales vistos en el conteo, uno por uno. El servidor repite sin problema: si la señal falla se
 * vuelve a tocar. Al abrir la Manga se traen del servidor los vistos de antes (si se recargó, se cayó la señal o se
 * volvió de la ficha); se recuerdan (el más nuevo primero) para poder deshacer y para armar las cuentas por categoría
 * al terminar, junto con los cortes del hato (sin cantidades) para no dejar fuera un potrero que no se vio.
 */
export function usarAnimalesVistos(conteoId: string, ficha: Ref<FichaDeConteo | null>, alCambiar: AlCambiar) {
  const { enviando, llamar } = usarLlamada();
  const vistos = ref<AnimalVisto[]>([]);
  const { cortesDelSistema, recuperando } = usarVistosDeAntes(conteoId, vistos);
  const aviso = ref('');

  async function anotar(animal: Animal): Promise<boolean> {
    const antes = ficha.value?.animalesContados;
    const nueva = await llamar(() => apiConteos.anotarAnimal(conteoId, animal.id));
    if (!nueva) return false;
    const yaEstaba = recordar(vistos.value, animal) || nueva.animalesContados === antes;
    aviso.value = avisoDeAnotado(rotuloDeAnimalEnManga(animal), yaEstaba, nueva.animalesContados);
    alCambiar(nueva);
    return true;
  }

  async function deshacer(animalId: string): Promise<void> {
    const nueva = await llamar(() => apiConteos.quitarAnimal(conteoId, animalId));
    if (!nueva) return;
    vistos.value = vistos.value.filter((visto) => visto.id !== animalId);
    aviso.value = '';
    usarAvisos().info('Animal quitado del conteo.');
    alCambiar(nueva);
  }

  return { vistos, cortesDelSistema, recuperando, aviso, enviando, anotar, deshacer };
}
