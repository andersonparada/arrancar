import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCastigos } from '../../servicios/castigos.api';
import { apiReportesDeCartera } from '../../servicios/reportes-de-cartera.api';
import type { Castigo, ConsultaDeCastigos } from '../../servicios/tipos-de-castigos';
import { CASTIGOS_POR_PAGINA, consultaDeCastigos, type FiltrosDeCastigos } from './fichas-de-castigo';

/** Pide la página de castigos; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(consulta: () => ConsultaDeCastigos) {
  const avisos = usarAvisos();
  const filas = ref<Castigo[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultima = 0;
  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const respuesta = await apiCastigos.listar(consulta());
      if (peticion !== ultima) return;
      [filas.value, total.value, fallo.value] = [respuesta.filas, respuesta.total, false];
    } catch (error) {
      if (peticion !== ultima) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar los castigos.');
    }
    cargando.value = false;
  }
  return { filas, total, cargando, fallo, cargar };
}

/** Los clientes para filtrar, también los inactivos: pueden tener castigos. */
function usarClientesDelFiltro() {
  const carga = usarCarga(() => apiReportesDeCartera.clientes(), [], 'No se pudo cargar la lista de clientes.');
  return computed(() => [
    { valor: null as string | null, texto: 'Todos los clientes' },
    ...carga.datos.value
      .map(({ id, nombre }) => ({ valor: id as string | null, texto: nombre }))
      .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' })),
  ]);
}

/** La lista de castigos, con filtros y páginas. */
export function usarCastigos() {
  const filtros = reactive<FiltrosDeCastigos>({ clienteId: null, estado: '' });
  const pagina = ref(1);
  const peticion = usarPeticion(() => consultaDeCastigos(filtros, pagina.value));
  watch(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);
  const paginas = computed(() => Math.max(1, Math.ceil(peticion.total.value / CASTIGOS_POR_PAGINA)));
  const clientes = usarClientesDelFiltro();
  return { ...peticion, filtros, pagina, paginas, limite: CASTIGOS_POR_PAGINA, clientes };
}
