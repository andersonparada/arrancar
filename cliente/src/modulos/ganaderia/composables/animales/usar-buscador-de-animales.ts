import { computed, ref, type Ref } from 'vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiAnimales, type Animal, type Sexo } from '../../servicios/animales.api';
import { conOpcionActual } from '../catalogos/opciones-con-actual';
import { tituloDeAnimal } from './filtros-del-hato';

const MAXIMO_DE_SUGERENCIAS = 20;

/** Cómo se lee un animal en el selector de madre o padre: su arete y, si tiene, su nombre. */
export const textoDeAnimalParaElegir = (animal: Animal): string =>
  animal.nombre && animal.arete ? `${animal.arete} · ${animal.nombre}` : tituloDeAnimal(animal);

/** Busca en el servidor los animales del sexo dado (o de cualquiera, sin sexo); una respuesta lenta no pisa a una búsqueda más nueva. */
function usarSugerencias(sexo: Sexo | null) {
  const encontrados = ref<Animal[]>([]);
  let ultimaBusqueda = 0;

  async function buscar(texto: string): Promise<void> {
    const busqueda = ++ultimaBusqueda;
    let animales: Animal[] = [];
    try {
      if (texto) animales = await apiAnimales.listar({ texto, limite: MAXIMO_DE_SUGERENCIAS });
    } catch {
      animales = [];
    }
    if (busqueda === ultimaBusqueda)
      encontrados.value = animales.filter((animal) => sexo === null || animal.sexo === sexo);
  }

  return { encontrados, buscar };
}

/**
 * Para elegir la madre (hembra) o el padre (macho) escribiendo su arete, sin traer todo el hato. Recuerda el que ya se
 * eligió para que no desaparezca de las opciones al seguir escribiendo.
 */
export function usarBuscadorDeAnimales(sexo: Sexo | null, elegido: Ref<string | null>, textoActual: () => string) {
  const { encontrados, buscar } = usarSugerencias(sexo);
  const recordado = ref<OpcionDeRegistro | null>(null);

  function recordarElegido(): void {
    const animal = encontrados.value.find((candidato) => candidato.id === elegido.value);
    if (animal) recordado.value = { valor: animal.id, texto: textoDeAnimalParaElegir(animal) };
  }

  const opciones = computed(() => {
    const base = [
      { valor: null, texto: 'Ninguno' },
      ...encontrados.value.map((animal) => ({ valor: animal.id, texto: textoDeAnimalParaElegir(animal) })),
    ];
    const texto = recordado.value?.valor === elegido.value ? recordado.value.texto : textoActual();
    return conOpcionActual(base, elegido.value, texto);
  });

  return { opciones, buscar, recordarElegido };
}
