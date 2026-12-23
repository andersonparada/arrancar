import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import {
  apiReportesDePlanilla,
  type PeriodoDeReporte,
  type ReporteTabular,
} from '../../servicios/reportes-de-planilla.api';
import { errorDelPeriodo, periodoPorOmision } from './edicion-de-reportes';

/** Lo que se le dice a quien no pudo traer el reporte: lo que dijo el servidor, que ya explica cómo corregir. */
const textoDelFallo = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo armar el reporte. Revise su conexión e intente de nuevo.';

/** La petición del reporte: descarta la respuesta de un pedido que ya quedó viejo y deja el mensaje del servidor si falla. */
function usarPeticionDeReporte() {
  const reporte = ref<ReporteTabular | null>(null);
  const cargando = ref(false);
  const error = ref('');
  let pedido = 0;

  const visto = ref<PeriodoDeReporte | null>(null);

  async function pedir(clave: string, periodo: PeriodoDeReporte): Promise<void> {
    const mio = ++pedido;
    cargando.value = true;
    error.value = '';
    try {
      const traido = await apiReportesDePlanilla.obtener(clave, periodo);
      if (mio !== pedido) return;
      reporte.value = traido;
      visto.value = periodo;
    } catch (fallo) {
      if (mio !== pedido) return;
      reporte.value = null;
      error.value = textoDelFallo(fallo);
    } finally {
      if (mio === pedido) cargando.value = false;
    }
  }

  return { reporte, cargando, error, pedir, visto };
}

const conFiltro = (periodo: PeriodoDeReporte, soloAtrasados: boolean): PeriodoDeReporte => ({
  ...periodo,
  ...(soloAtrasados ? { soloAtrasados } : {}),
});

/**
 * Un reporte de Planilla por su clave y período. Se arma al abrir y cada vez que se pide. El error del período solo
 * se muestra después de intentar, y lo que el servidor rechaza (permisos, rango) se muestra con su mensaje.
 */
export function usarReporteTabular(clave: Ref<string>) {
  const periodo = reactive<PeriodoDeReporte>(periodoPorOmision(new Date()));
  const peticion = usarPeticionDeReporte();
  const intentado = ref(false);
  const errorDeFechas = computed(() => (intentado.value ? errorDelPeriodo(periodo) : null));

  const soloAtrasados = ref(false);

  async function generar(): Promise<void> {
    intentado.value = true;
    if (!errorDelPeriodo(periodo)) await peticion.pedir(clave.value, conFiltro(periodo, soloAtrasados.value));
  }

  const elegirPeriodo = (nuevo: PeriodoDeReporte) => void (Object.assign(periodo, nuevo), generar());

  function empezar(): void {
    Object.assign(periodo, periodoPorOmision(new Date()));
    peticion.reporte.value = null;
    peticion.error.value = '';
    intentado.value = soloAtrasados.value = false;
    void generar();
  }

  onMounted(empezar);
  watch(clave, empezar);
  const { reporte, cargando, error, visto } = peticion;
  return { periodo, soloAtrasados, visto, reporte, cargando, error, errorDeFechas, generar, elegirPeriodo };
}

/** El Excel del reporte que se está viendo (con su período, no con lo que haya quedado escrito en el filtro); el botón se bloquea mientras se genera para no gastar el límite por minuto. */
export function usarExcelDeReporte(reporte: Ref<ReporteTabular | null>, filtro?: Ref<PeriodoDeReporte | null>) {
  const avisos = usarAvisos();
  const exportando = ref(false);

  async function exportar(): Promise<void> {
    const visto = reporte.value;
    if (exportando.value || !visto) return;
    exportando.value = true;
    try {
      const periodo = { desde: visto.desde, hasta: visto.hasta };
      const atrasados = filtro?.value?.soloAtrasados ? { soloAtrasados: true } : {};
      guardarArchivo(await apiReportesDePlanilla.exportar(visto.clave, { ...periodo, ...atrasados }));
    } catch (fallo) {
      avisos.error(textoDelFallo(fallo));
    } finally {
      exportando.value = false;
    }
  }

  return { exportando, exportar };
}
