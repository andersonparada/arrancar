import { conRasgo } from '../especies';
import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiAnimales, type AnimalEnLista, type CabezasPorCategoria } from '../../servicios/animales.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import {
  ANIMALES_POR_PAGINA,
  consultaDelHato,
  consultaDeContadores,
  filtrosVacios,
  hayFiltros,
  resumenDeCabezas,
  type FiltrosDelHato,
} from './filtros-del-hato';
import { categoriasDeLasEspecies } from './textos-de-animales';

const mensajeDe = (error: unknown): string => (error instanceof Error ? error.message : 'No se pudo cargar el hato.');

/** Pide los animales con los filtros, sin que una respuesta lenta pise a una más nueva. */
function usarPaginas(filtros: FiltrosDelHato) {
  const avisos = usarAvisos();
  const animales = ref<AnimalEnLista[]>([]);
  const cargando = ref(false);
  const hayMas = ref(false);
  let ultimoPedido = 0;

  async function cargar(agregar = false): Promise<void> {
    const pedido = ++ultimoPedido;
    const vigente = () => pedido === ultimoPedido;
    cargando.value = true;
    try {
      const pagina = await apiAnimales.listar(consultaDelHato(filtros, agregar ? animales.value.length : 0));
      if (!vigente()) return;
      animales.value = agregar ? [...animales.value, ...pagina] : pagina;
      hayMas.value = pagina.length === ANIMALES_POR_PAGINA;
    } catch (error) {
      if (vigente()) avisos.error(mensajeDe(error));
    } finally {
      if (vigente()) cargando.value = false;
    }
  }

  return { animales, cargando, hayMas, cargar };
}

/** Las cabezas por categoría de todo el hato con los filtros (las cuenta el servidor, no la página cargada). */
function usarContadores(filtros: FiltrosDelHato) {
  const porCategoria = ref<CabezasPorCategoria[]>([]);
  let ultimoPedido = 0;

  async function contar(): Promise<void> {
    const pedido = ++ultimoPedido;
    try {
      const cuentas = await apiAnimales.cabezasPorCategoria(consultaDeContadores(filtros));
      if (pedido === ultimoPedido) porCategoria.value = cuentas;
    } catch {
      // Los contadores son un apoyo: si fallan, la lista (que ya avisa sus errores) sigue sirviendo.
      if (pedido === ultimoPedido) porCategoria.value = [];
    }
  }

  return { porCategoria, contar };
}

/** Lo que se calcula de los animales que se ven: cómo se resume y qué filtros hay. */
function usarResumen(animales: Ref<AnimalEnLista[]>, hayMas: Ref<boolean>, filtros: FiltrosDelHato) {
  const habilitadas = usarEspeciesHabilitadas();
  return {
    especies: computed(() => conRasgo(habilitadas.value, 'porAnimal')),
    categorias: computed(() => categoriasDeLasEspecies(habilitadas.value)),
    conFiltros: computed(() => hayFiltros(filtros)),
    resumen: computed(() => resumenDeCabezas(animales.value.length, hayMas.value)),
  };
}

/** El hato: buscar y filtrar los animales, ver más, y las listas para elegir fincas y potreros. */
export function usarHato() {
  const filtros = reactive<FiltrosDelHato>(filtrosVacios());
  const { animales, cargando, hayMas, cargar: cargarPagina } = usarPaginas(filtros);
  const { porCategoria, contar } = usarContadores(filtros);
  const cargar = () => Promise.all([cargarPagina(), contar()]).then(() => undefined);

  // El potrero es de una finca: al cambiar de finca, el potrero elegido ya no vale.
  watch(
    () => filtros.localidadId,
    () => (filtros.parcelaId = null),
  );
  alDejarDeEscribir(filtros, cargar);
  onMounted(cargar);

  return {
    filtros,
    animales,
    cargando,
    hayMas,
    porCategoria,
    catalogos: usarCatalogos(['ganaderia.animales.ver']),
    ...usarResumen(animales, hayMas, filtros),
    verMas: () => cargarPagina(true),
    quitarFiltros: () => Object.assign(filtros, filtrosVacios()),
    intercambio: usarIntercambio(apiAnimales.intercambio, cargar),
  };
}
