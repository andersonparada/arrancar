import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { errorDelPeriodo, periodoPorOmision, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import { apiReportesDeProduccion, type ReporteDeProduccion } from '../../servicios/reportes.api';

/** Lo que dijo el servidor, que ya explica cómo corregir. */
const textoDelFallo = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo armar el reporte. Revise su conexión e intente de nuevo.';

/** La petición del reporte: descarta la respuesta de un pedido viejo y deja el mensaje si falla. */
function usarPeticion() {
  const reporte = ref<ReporteDeProduccion | null>(null);
  const cargando = ref(false);
  const error = ref('');
  let pedido = 0;

  async function pedir(clave: string, periodo: Periodo): Promise<void> {
    const mio = ++pedido;
    cargando.value = true;
    error.value = '';
    try {
      const traido = await apiReportesDeProduccion.obtener(clave, periodo);
      if (mio === pedido) reporte.value = traido;
    } catch (fallo) {
      if (mio !== pedido) return;
      reporte.value = null;
      error.value = textoDelFallo(fallo);
    } finally {
      if (mio === pedido) cargando.value = false;
    }
  }

  return { reporte, cargando, error, pedir };
}

/** El Excel de lo que se está viendo, con su período. */
function usarExcel(reporte: Ref<ReporteDeProduccion | null>) {
  const avisos = usarAvisos();
  return async function exportar(): Promise<void> {
    const visto = reporte.value;
    if (!visto) return;
    try {
      const periodo = { desde: visto.desde, hasta: visto.hasta };
      guardarArchivo(await apiReportesDeProduccion.exportar(visto.clave, periodo));
    } catch (fallo) {
      avisos.error(textoDelFallo(fallo));
    }
  };
}

/** Un reporte por su clave y período: se arma al abrir (si se puede ver) y cada vez que se pide. */
export function usarReporteDeProduccion(clave: Ref<string>, disponible: Ref<boolean>) {
  const periodo = reactive<Periodo>(periodoPorOmision(new Date()));
  const { reporte, cargando, error, pedir } = usarPeticion();
  const intentado = ref(false);
  const errorDeFechas = computed(() => (intentado.value ? errorDelPeriodo(periodo) : null));

  async function generar(): Promise<void> {
    intentado.value = true;
    if (!errorDelPeriodo(periodo)) await pedir(clave.value, { ...periodo });
  }

  function elegirPeriodo(nuevo: Periodo): void {
    Object.assign(periodo, nuevo);
    void generar();
  }

  function empezar(): void {
    reporte.value = null;
    error.value = '';
    intentado.value = false;
    if (disponible.value) void generar();
  }

  onMounted(empezar);
  watch(clave, empezar);
  const exportar = usarExcel(reporte);
  return { periodo, reporte, cargando, error, errorDeFechas, generar, elegirPeriodo, exportar };
}
