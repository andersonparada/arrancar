import { computed, ref, type Ref } from 'vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiReferenciasDePlanilla, type PersonaParaElegir } from '../../servicios/referencias-de-planilla.api';

const MINIMO_DE_LETRAS = 2;

/** Cómo se lee una persona en el selector: su nombre y, si lo tiene, que ya trae DPI. */
export const textoDePersona = (persona: PersonaParaElegir): string =>
  persona.dpi ? `${persona.nombreMostrar} · DPI ${persona.dpi}` : persona.nombreMostrar;

/** Busca en el servidor; una respuesta lenta no pisa a una búsqueda más nueva. */
function usarSugerencias() {
  const encontradas = ref<PersonaParaElegir[]>([]);
  let ultimaBusqueda = 0;

  async function buscar(texto: string): Promise<void> {
    const busqueda = ++ultimaBusqueda;
    let personas: PersonaParaElegir[] = [];
    try {
      if (texto.length >= MINIMO_DE_LETRAS) personas = await apiReferenciasDePlanilla.buscarPersonas(texto);
    } catch {
      personas = [];
    }
    if (busqueda === ultimaBusqueda) encontradas.value = personas;
  }
  return { encontradas, buscar };
}

/**
 * Para elegir a la persona de Terceros escribiendo su nombre, sin traer a todos. Recuerda la que ya se eligió para que
 * no desaparezca de las opciones al seguir escribiendo.
 */
export function usarBuscadorDePersonas(elegida: Ref<string | null>) {
  const { encontradas, buscar } = usarSugerencias();
  const recordada = ref<OpcionDeRegistro | null>(null);

  function recordarElegida(): void {
    const persona = encontradas.value.find((candidata) => candidata.id === elegida.value);
    if (persona) recordada.value = { valor: persona.id, texto: textoDePersona(persona) };
  }

  const opciones = computed<OpcionDeRegistro[]>(() => {
    const base = encontradas.value.map((persona) => ({ valor: persona.id, texto: textoDePersona(persona) }));
    const guardada = recordada.value;
    const conElegida = guardada && !base.some((opcion) => opcion.valor === guardada.valor) ? [guardada, ...base] : base;
    return [{ valor: null, texto: 'Escriba el nombre para buscar' }, ...conElegida];
  });

  return { opciones, buscar, recordarElegida, personaDe: (id: string) => encontradas.value.find((p) => p.id === id) };
}
