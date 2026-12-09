import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiAnimales, type Animal, type FiltrosDeAnimales } from '../../servicios/animales.api';
import type { Especie } from '../especies';
import { MAXIMO_DE_RESULTADOS } from './seleccion-de-animales';

/** Lo que limita la búsqueda: solo animales de esta finca y de esta especie (por ejemplo, los que caben en un lote). */
export interface LimitesDeBusqueda {
  localidadId?: string;
  especie?: Especie;
}

const consulta = (limites: LimitesDeBusqueda, texto: string): FiltrosDeAnimales => ({
  ...limites,
  texto: texto.trim() || undefined,
  limite: MAXIMO_DE_RESULTADOS,
});

/** Busca animales por arete, DIIO o nombre mientras se escribe; una respuesta lenta no pisa a una más nueva. */
export function usarBusquedaParaElegir(limites: () => LimitesDeBusqueda, texto: Ref<string>) {
  const avisos = usarAvisos();
  const resultados = ref<Animal[]>([]);
  const cargando = ref(false);
  const hayMas = ref(false);
  let ultimaBusqueda = 0;

  async function buscar(): Promise<void> {
    const busqueda = ++ultimaBusqueda;
    cargando.value = true;
    try {
      const pagina = await apiAnimales.listar(consulta(limites(), texto.value));
      if (busqueda !== ultimaBusqueda) return;
      resultados.value = pagina;
      hayMas.value = pagina.length === MAXIMO_DE_RESULTADOS;
    } catch (error) {
      if (busqueda === ultimaBusqueda) avisos.error(error instanceof Error ? error.message : 'No se pudo buscar.');
    } finally {
      if (busqueda === ultimaBusqueda) cargando.value = false;
    }
  }

  alDejarDeEscribir([texto, () => JSON.stringify(limites())], buscar);
  return { resultados, cargando, hayMas, buscar };
}
