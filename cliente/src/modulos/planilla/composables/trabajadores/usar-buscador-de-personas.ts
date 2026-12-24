import { computed, ref, type Ref } from 'vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiReferenciasDePlanilla, type PersonaParaElegir } from '../../servicios/referencias-de-planilla.api';
import { avisoDeBusqueda, MINIMO_DE_LETRAS } from './aviso-de-busqueda';

/** Cómo se lee una persona en el selector: su nombre y, si lo tiene, que ya trae DPI. */
export const textoDePersona = (persona: PersonaParaElegir): string =>
  persona.dpi ? `${persona.nombreMostrar} · DPI ${persona.dpi}` : persona.nombreMostrar;

type Buscador = (texto: string) => Promise<PersonaParaElegir[]>;

/** Busca en el servidor; una respuesta lenta no pisa a una búsqueda más nueva. */
function usarSugerencias(enElServidor: Buscador) {
  const encontradas = ref<PersonaParaElegir[]>([]);
  /** Lo último que se buscó y ya respondió. */
  const buscado = ref('');
  let ultimaBusqueda = 0;

  async function buscar(texto: string): Promise<void> {
    const busqueda = ++ultimaBusqueda;
    let personas: PersonaParaElegir[] = [];
    try {
      if (texto.length >= MINIMO_DE_LETRAS) personas = await enElServidor(texto);
    } catch {
      personas = [];
    }
    if (busqueda !== ultimaBusqueda) return;
    encontradas.value = personas;
    buscado.value = texto;
  }
  return { encontradas, buscado, buscar };
}

/**
 * Para elegir a la persona de Terceros escribiendo su nombre, sin traer a todos. Recuerda la que ya se eligió para que
 * no desaparezca de las opciones al seguir escribiendo. Con `conEmpresas` también encuentra instituciones.
 */
export function usarBuscadorDePersonas(elegida: Ref<string | null>, { conEmpresas = false } = {}) {
  const { encontradas, buscado, buscar } = usarSugerencias((texto) =>
    conEmpresas ? apiReferenciasDePlanilla.buscarTerceros(texto) : apiReferenciasDePlanilla.buscarPersonas(texto),
  );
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
  const aviso = computed(() => avisoDeBusqueda(buscado.value, encontradas.value.length));

  return {
    opciones,
    aviso,
    buscar,
    recordarElegida,
    personaDe: (id: string) => encontradas.value.find((p) => p.id === id),
  };
}
