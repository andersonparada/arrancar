import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiCuentasPorCobrar, type DocumentoPorCobrar } from '../servicios/cuentas-por-cobrar.api';
import {
  consultaDeDocumentos,
  DOCUMENTOS_POR_PAGINA,
  filtrosIniciales,
  paginasEnTotal,
  type FiltrosDeDocumentos,
} from './filtros-de-documentos';

/** Pide la página de documentos; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(construirConsulta: () => Parameters<typeof apiCuentasPorCobrar.listar>[0]) {
  const avisos = usarAvisos();
  const documentos = ref<DocumentoPorCobrar[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultimaPeticion = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultimaPeticion;
    cargando.value = true;
    try {
      const respuesta = await apiCuentasPorCobrar.listar(construirConsulta());
      if (peticion !== ultimaPeticion) return;
      documentos.value = respuesta.elementos;
      total.value = respuesta.total;
      fallo.value = false;
    } catch (error) {
      if (peticion !== ultimaPeticion) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la lista.');
    }
    cargando.value = false;
  }

  return { documentos, total, cargando, fallo, cargar };
}

/** La lista de documentos por cobrar, de todos los clientes o de uno: filtros, página y recarga cuando cambian. */
export function usarListaDeDocumentos(clienteId: () => string | undefined, limite = DOCUMENTOS_POR_PAGINA) {
  const filtros = reactive<FiltrosDeDocumentos>(filtrosIniciales());
  const pagina = ref(1);
  const { documentos, total, cargando, fallo, cargar } = usarPeticion(() =>
    consultaDeDocumentos(filtros, { clienteId: clienteId(), pagina: pagina.value, limite }),
  );

  // Cambiar un filtro vuelve a la primera página; si ya estaba en ella, recarga directo.
  alDejarDeEscribir(filtros, () => (pagina.value === 1 ? cargar() : (pagina.value = 1)));
  watch(pagina, cargar);
  watch(clienteId, () => (pagina.value === 1 ? cargar() : (pagina.value = 1)));
  onMounted(cargar);

  return {
    documentos,
    total,
    pagina,
    cargando,
    fallo,
    filtros,
    limite,
    recargar: cargar,
    paginas: computed(() => paginasEnTotal(total.value, limite)),
    quitarFiltros: () => Object.assign(filtros, filtrosIniciales()),
  };
}
