import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiVentas } from '../../servicios/ventas.api';
import type { ConsultaDeVentas, VentaEnLista } from '../../servicios/tipos-de-lista-de-ventas';
import { paginasEnTotal } from '../filtros-de-documentos';
import { consultaDeVentas, filtrosInicialesDeVentas, VENTAS_POR_PAGINA } from './lista-de-ventas';

/** Pide la página de ventas; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticionDeVentas(construirConsulta: () => ConsultaDeVentas) {
  const avisos = usarAvisos();
  const ventas = ref<VentaEnLista[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref<string | null>(null);
  let ultima = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const pagina = await apiVentas.listar(construirConsulta());
      if (peticion !== ultima) return;
      [ventas.value, total.value, fallo.value] = [pagina.filas, pagina.total, null];
    } catch (error) {
      if (peticion !== ultima) return;
      // Las filas anteriores no responden a lo que se filtró: se quitan para no confundirlas con el resultado.
      [ventas.value, total.value] = [[], 0];
      fallo.value = error instanceof Error ? error.message : 'No se pudo cargar la lista de ventas.';
      avisos.error(fallo.value);
    }
    cargando.value = false;
  }

  return { ventas, total, cargando, fallo, cargar };
}

/** La pantalla «Ventas»: filtros, página y recarga cuando cambian. */
export function usarListaDeVentas() {
  const filtros = reactive(filtrosInicialesDeVentas());
  const pagina = ref(1);
  const peticion = usarPeticionDeVentas(() => consultaDeVentas(filtros, pagina.value));

  alDejarDeEscribir(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);

  return {
    ...peticion,
    filtros,
    pagina,
    limite: VENTAS_POR_PAGINA,
    paginas: computed(() => paginasEnTotal(peticion.total.value, VENTAS_POR_PAGINA)),
    quitarFiltros: () => Object.assign(filtros, filtrosInicialesDeVentas()),
  };
}
