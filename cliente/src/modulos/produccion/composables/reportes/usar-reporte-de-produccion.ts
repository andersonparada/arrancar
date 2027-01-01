import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { errorDelPeriodo, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import { apiReportesDeProduccion, type FiltrosDeReporte, type ReporteDeProduccion } from '../../servicios/reportes.api';
import { consultaDe, filtrosDe } from './filtros-en-la-direccion';

/** Lo que dijo el servidor, que ya explica cómo corregir. */
const textoDelFallo = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo armar el reporte. Revise su conexión e intente de nuevo.';

/** La petición del reporte: descarta la respuesta de un pedido viejo y deja el mensaje si falla. */
function usarPeticion() {
  const reporte = ref<ReporteDeProduccion | null>(null);
  const cargando = ref(false);
  const error = ref('');
  /** Lo que se pidió para armar lo que se ve: el Excel sale igual. */
  const visto = ref<FiltrosDeReporte | null>(null);
  let pedido = 0;

  async function pedir(clave: string, filtros: FiltrosDeReporte): Promise<void> {
    const mio = ++pedido;
    cargando.value = true;
    error.value = '';
    try {
      const traido = await apiReportesDeProduccion.obtener(clave, filtros);
      if (mio !== pedido) return;
      reporte.value = traido;
      visto.value = filtros;
    } catch (fallo) {
      if (mio !== pedido) return;
      reporte.value = null;
      error.value = textoDelFallo(fallo);
    } finally {
      if (mio === pedido) cargando.value = false;
    }
  }

  return { reporte, cargando, error, visto, pedir };
}

/** El Excel de lo que se está viendo, con sus filtros. */
function usarExcel({ reporte, visto }: Pick<ReturnType<typeof usarPeticion>, 'reporte' | 'visto'>) {
  const avisos = usarAvisos();
  return async function exportar(): Promise<void> {
    if (!reporte.value || !visto.value) return;
    try {
      guardarArchivo(await apiReportesDeProduccion.exportar(reporte.value.clave, visto.value));
    } catch (fallo) {
      avisos.error(textoDelFallo(fallo));
    }
  };
}

/** El período y la receta, leídos de la dirección y vueltos a escribir en ella al pedir el reporte. */
function usarFiltros() {
  const ruta = useRoute();
  const router = useRouter();
  const periodo = reactive<Periodo>(filtrosDe(ruta.query, new Date()).periodo);
  const recetaId = ref('');

  function leer(): void {
    const leidos = filtrosDe(ruta.query, new Date());
    Object.assign(periodo, leidos.periodo);
    recetaId.value = leidos.recetaId;
  }

  function escribir(): FiltrosDeReporte {
    const consulta = consultaDe(periodo, recetaId.value);
    void router.replace({ query: { ...consulta } });
    return consulta;
  }

  return { periodo, recetaId, leer, escribir };
}

/** Un período frecuente o una receta arman el reporte de un toque. */
function alElegir({ periodo, recetaId }: { periodo: Periodo; recetaId: Ref<string> }, generar: () => unknown) {
  return {
    elegirPeriodo: (nuevo: Periodo): void => {
      Object.assign(periodo, nuevo);
      void generar();
    },
    elegirReceta: (id: string): void => {
      recetaId.value = id;
      void generar();
    },
  };
}

/** Al abrir la pantalla y al pasar a otro reporte. */
function alEmpezar(clave: Ref<string>, empezar: () => void): void {
  onMounted(empezar);
  watch(clave, empezar);
}

/** Un reporte por su clave y sus filtros: se arma al abrir (si se puede ver) y cada vez que se pide. */
export function usarReporteDeProduccion(clave: Ref<string>, disponible: Ref<boolean>) {
  const { periodo, recetaId, leer, escribir } = usarFiltros();
  const peticion = usarPeticion();
  const intentado = ref(false);
  const errorDeFechas = computed(() => (intentado.value ? errorDelPeriodo(periodo) : null));

  async function generar(): Promise<void> {
    intentado.value = true;
    if (!errorDelPeriodo(periodo)) await peticion.pedir(clave.value, escribir());
  }

  function empezar(): void {
    peticion.reporte.value = null;
    peticion.error.value = '';
    intentado.value = false;
    leer();
    if (disponible.value) void generar();
  }

  alEmpezar(clave, empezar);
  const { reporte, cargando, error } = peticion;
  const exportar = usarExcel(peticion);
  const filtros = { periodo, recetaId, errorDeFechas, generar, ...alElegir({ periodo, recetaId }, generar) };
  return { ...filtros, reporte, cargando, error, exportar };
}
