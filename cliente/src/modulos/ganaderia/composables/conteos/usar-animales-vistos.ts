import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { Animal } from '../../servicios/animales.api';
import { apiConteos, type FichaDeConteo } from '../../servicios/conteos.api';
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

/**
 * Anotar y quitar animales vistos en el conteo, uno por uno. El servidor repite sin problema: si la señal falla se
 * vuelve a tocar. Los vistos de esta sesión se recuerdan (el más nuevo primero) para poder deshacer y para armar las
 * cuentas por categoría al terminar.
 */
export function usarAnimalesVistos(ficha: Ref<FichaDeConteo | null>, alCambiar: (ficha: FichaDeConteo) => void) {
  const { enviando, llamar } = usarLlamada();
  const vistos = ref<AnimalVisto[]>([]);
  const aviso = ref('');

  async function anotar(animal: Animal): Promise<boolean> {
    const antes = ficha.value;
    const nueva = antes ? await llamar(() => apiConteos.anotarAnimal(antes.id, animal.id)) : null;
    if (!antes || !nueva) return false;
    const yaEstaba = vistos.value.some((v) => v.id === animal.id) || nueva.animalesContados === antes.animalesContados;
    if (!vistos.value.some((v) => v.id === animal.id)) vistos.value.unshift(comoVisto(animal));
    aviso.value = avisoDeAnotado(rotuloDeAnimalEnManga(animal), yaEstaba, nueva.animalesContados);
    alCambiar(nueva);
    return true;
  }

  async function deshacer(animalId: string): Promise<void> {
    const actual = ficha.value;
    const nueva = actual ? await llamar(() => apiConteos.quitarAnimal(actual.id, animalId)) : null;
    if (!nueva) return;
    vistos.value = vistos.value.filter((visto) => visto.id !== animalId);
    aviso.value = '';
    usarAvisos().info('Animal quitado del conteo.');
    alCambiar(nueva);
  }

  return { vistos, aviso, enviando, anotar, deshacer };
}
