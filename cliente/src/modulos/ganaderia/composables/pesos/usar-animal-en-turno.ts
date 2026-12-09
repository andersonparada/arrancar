import { ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiPesajes, type Pesaje } from '../../servicios/pesajes.api';
import { claveNueva, rotuloDeAnimalEnManga, type AnimalParaPesar, type PesadaCapturada } from './captura-de-manga';

/** El último pesaje que tiene el animal elegido, para que el operador note un peso mal escrito. */
function usarUltimoPeso() {
  const sesion = usarSesion();
  const ultimo = ref<Pesaje | null>(null);
  let consulta = 0;

  async function cargar(animalId: string | null): Promise<void> {
    const actual = ++consulta;
    ultimo.value = null;
    if (!animalId || !sesion.puede('ganaderia.pesajes.ver')) return;
    try {
      const { pesajes } = await apiPesajes.historialDelAnimal(animalId);
      if (actual === consulta) ultimo.value = pesajes[pesajes.length - 1] ?? null;
    } catch {
      // El último peso es solo una ayuda: sin él se puede seguir pesando.
    }
  }

  return { ultimo, cargar };
}

/** Por qué un animal no se puede volver a pesar en la misma manga, dicho con lo que hay que hacer. */
const avisoDeYaPesado = (animal: AnimalParaPesar, pesoTexto: string): string =>
  `${rotuloDeAnimalEnManga(animal)} ya se pesó en esta manga (${pesoTexto}). ` +
  'Para cambiarlo, toque «Deshacer» en la lista y vuelva a pesarlo.';

/** Lo escrito, el animal elegido y el aviso; si se cambia lo escrito, el animal deja de estar elegido. */
function usarCampoDelAnimal() {
  const texto = ref('');
  const elegido = ref<AnimalParaPesar | null>(null);
  const aviso = ref('');

  watch(texto, (escrito) => {
    aviso.value = '';
    if (elegido.value && escrito !== rotuloDeAnimalEnManga(elegido.value)) elegido.value = null;
  });

  function limpiar(): void {
    elegido.value = null;
    texto.value = '';
    aviso.value = '';
  }

  return { texto, elegido, aviso, limpiar };
}

/**
 * El animal que se está pesando: lo escrito, el elegido y el aviso de por qué no se pudo elegir. Cada elección trae su
 * propia clave de captura, que no cambia mientras se reintenta guardar.
 */
export function usarAnimalEnTurno(pesadas: Ref<PesadaCapturada[]>, mostrar: (kilos: number) => string) {
  const campo = usarCampoDelAnimal();
  const ultimoPeso = usarUltimoPeso();
  let clave = claveNueva();

  function elegir(animal: AnimalParaPesar): boolean {
    const previa = pesadas.value.find((pesada) => pesada.animalId === animal.id);
    if (previa) {
      campo.aviso.value = avisoDeYaPesado(animal, mostrar(previa.pesoKg));
      return false;
    }
    campo.elegido.value = animal;
    campo.texto.value = rotuloDeAnimalEnManga(animal);
    clave = claveNueva();
    void ultimoPeso.cargar(animal.id);
    return true;
  }

  function limpiar(): void {
    campo.limpiar();
    void ultimoPeso.cargar(null);
  }

  return { ...campo, ultimoPeso: ultimoPeso.ultimo, elegir, limpiar, clave: () => clave };
}
