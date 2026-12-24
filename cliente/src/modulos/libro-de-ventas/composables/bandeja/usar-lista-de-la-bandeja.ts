import { onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiDteEmitidos, type DteEmitido, type EstadoDeDte } from '../../servicios/dte-emitidos.api';
import { hayDteCargados } from './hay-dte-cargados';
import { consultaDeLaBandeja, filtrosDeLaBandejaVacios, type FiltrosDeLaBandeja } from './datos-de-la-bandeja';

/** La página pedida y, si los pendientes salen vacíos, si alguna vez se cargó un DTE. */
async function pedirPagina(estado: EstadoDeDte, consulta: ReturnType<typeof consultaDeLaBandeja>) {
  const respuesta = await apiDteEmitidos.listar(consulta);
  const hayDte = await hayDteCargados(estado, respuesta.total, () => apiDteEmitidos.listar({ limite: 1 }));
  return { ...respuesta, hayDte };
}

/** Pide la página de filas; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticionDeLaBandeja(estado: EstadoDeDte, filtros: FiltrosDeLaBandeja, pagina: { value: number }) {
  const avisos = usarAvisos();
  const filas = ref<DteEmitido[]>([]);
  const total = ref(0);
  const hayDte = ref(false);
  const cargando = ref(true);
  let ultimaPeticion = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultimaPeticion;
    cargando.value = true;
    try {
      const respuesta = await pedirPagina(estado, consultaDeLaBandeja(estado, filtros, pagina.value));
      if (peticion !== ultimaPeticion) return;
      filas.value = respuesta.elementos;
      total.value = respuesta.total;
      hayDte.value = respuesta.hayDte;
    } catch (error) {
      if (peticion !== ultimaPeticion) return;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la bandeja.');
    }
    cargando.value = false;
  }

  return { filas, total, hayDte, cargando, cargar };
}

/** Las filas de una pestaña de la bandeja: filtros, página y recarga cuando cambian. */
export function usarListaDeLaBandeja(estado: EstadoDeDte) {
  const filtros = reactive(filtrosDeLaBandejaVacios());
  const pagina = ref(1);
  const peticion = usarPeticionDeLaBandeja(estado, filtros, pagina);

  /** Pone las filas que el servidor devolvió ya cambiadas, sin volver a pedir la página. */
  const reemplazar = (cambiadas: readonly DteEmitido[]): void => {
    const porId = new Map(cambiadas.map((fila) => [fila.id, fila]));
    peticion.filas.value = peticion.filas.value.map((fila) => porId.get(fila.id) ?? fila);
  };

  // Cambiar un filtro vuelve a la primera página; si ya estaba en ella, recarga directo.
  alDejarDeEscribir(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);

  const quitarFiltros = (): void => {
    Object.assign(filtros, filtrosDeLaBandejaVacios());
  };

  return { ...peticion, filtros, pagina, reemplazar, quitarFiltros };
}
