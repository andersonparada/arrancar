import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCompensaciones, type Compensacion } from '../../servicios/compensaciones.api';
import {
  COMPENSACIONES_POR_PAGINA,
  consultaDeCompensaciones,
  type FiltrosDeCompensaciones,
} from './fichas-de-compensacion';
import { usarClientesDelFiltro } from './usar-clientes-del-filtro';

/** Pide la página; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(filtros: FiltrosDeCompensaciones, pagina: () => number) {
  const avisos = usarAvisos();
  const filas = ref<Compensacion[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultima = 0;
  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const respuesta = await apiCompensaciones.listar(consultaDeCompensaciones(filtros, pagina()));
      if (peticion !== ultima) return;
      [filas.value, total.value, fallo.value] = [respuesta.filas, respuesta.total, false];
    } catch (error) {
      if (peticion !== ultima) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las compensaciones.');
    }
    cargando.value = false;
  }
  return { filas, total, cargando, fallo, cargar };
}

/** La lista de compensaciones, con filtros y páginas. */
export function usarListaDeCompensaciones() {
  const filtros = reactive<FiltrosDeCompensaciones>({ clienteId: null, estado: '', desde: '', hasta: '' });
  const pagina = ref(1);
  const peticion = usarPeticion(filtros, () => pagina.value);
  watch(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);
  const paginas = computed(() => Math.max(1, Math.ceil(peticion.total.value / COMPENSACIONES_POR_PAGINA)));
  const clientes = usarClientesDelFiltro();
  return { ...peticion, filtros, pagina, paginas, limite: COMPENSACIONES_POR_PAGINA, clientes };
}
