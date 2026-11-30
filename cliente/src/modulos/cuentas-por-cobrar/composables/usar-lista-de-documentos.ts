import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiCuentasPorCobrar, type DocumentoPorCobrar } from '../servicios/cuentas-por-cobrar.api';
import {
  cantidadDeFiltros,
  consultaDeDocumentos,
  DOCUMENTOS_POR_PAGINA,
  filtrosIniciales,
  paginasEnTotal,
  type FiltrosDeDocumentos,
} from './filtros-de-documentos';

type Consulta = Parameters<typeof apiCuentasPorCobrar.listar>[0];
const mensajeDeFallo = (error: unknown) => (error instanceof Error ? error.message : 'No se pudo cargar la lista.');

/** Pide la página de documentos; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(construirConsulta: () => Consulta, sinFiltrosAhora: () => boolean) {
  const avisos = usarAvisos();
  const [documentos, total] = [ref<DocumentoPorCobrar[]>([]), ref(0)];
  const [cargando, fallo, resultadoSinFiltros] = [ref(true), ref(false), ref(true)];
  let ultimaPeticion = 0;
  async function cargar(): Promise<void> {
    const peticion = ++ultimaPeticion;
    cargando.value = true;
    const sinFiltros = sinFiltrosAhora();
    try {
      const respuesta = await apiCuentasPorCobrar.listar(construirConsulta());
      if (peticion !== ultimaPeticion) return;
      [documentos.value, total.value] = [respuesta.elementos, respuesta.total];
      [resultadoSinFiltros.value, fallo.value] = [sinFiltros, false];
    } catch (error) {
      if (peticion !== ultimaPeticion) return;
      fallo.value = true;
      avisos.error(mensajeDeFallo(error));
    }
    cargando.value = false;
  }

  return { documentos, total, cargando, fallo, resultadoSinFiltros, cargar };
}

/** La lista de documentos por cobrar, de todos los clientes o de uno: filtros, página y recarga cuando cambian. */
export function usarListaDeDocumentos(clienteId: () => string | undefined, limite = DOCUMENTOS_POR_PAGINA) {
  const filtros = reactive<FiltrosDeDocumentos>(filtrosIniciales());
  const pagina = ref(1);
  const { documentos, total, cargando, fallo, resultadoSinFiltros, cargar } = usarPeticion(
    () => consultaDeDocumentos(filtros, { clienteId: clienteId(), pagina: pagina.value, limite }),
    () => cantidadDeFiltros(filtros) === 0,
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
    resultadoSinFiltros,
    filtros,
    limite,
    recargar: cargar,
    paginas: computed(() => paginasEnTotal(total.value, limite)),
    quitarFiltros: () => Object.assign(filtros, filtrosIniciales()),
  };
}
