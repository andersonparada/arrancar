import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { errorDelPeriodo, periodoPorOmision, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import { apiReportesDeCultivos, type ReporteDeCultivos } from '../../servicios/reportes.api';

/** Lo que dijo el servidor, que ya explica cómo corregir. */
const textoDelFallo = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo armar el reporte. Revise su conexión e intente de nuevo.';

/** La petición del reporte: descarta la respuesta de un pedido que ya quedó viejo y deja el mensaje si falla. */
function usarPeticion() {
  const reporte = ref<ReporteDeCultivos | null>(null);
  const cargando = ref(false);
  const error = ref('');
  let pedido = 0;

  async function pedir(clave: string, periodo: Periodo): Promise<void> {
    const mio = ++pedido;
    cargando.value = true;
    error.value = '';
    try {
      const traido = await apiReportesDeCultivos.obtener(clave, periodo);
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

/** Un reporte de Cultivos por su clave y período. Se arma al abrir (salvo sin permiso) y cada vez que se pide. */
export function usarReporteDeCultivos(clave: Ref<string>, disponible: Ref<boolean>) {
  const periodo = reactive<Periodo>(periodoPorOmision(new Date()));
  const peticion = usarPeticion();
  const intentado = ref(false);
  const errorDeFechas = computed(() => (intentado.value ? errorDelPeriodo(periodo) : null));

  async function generar(): Promise<void> {
    intentado.value = true;
    if (!errorDelPeriodo(periodo)) await peticion.pedir(clave.value, { ...periodo });
  }

  function elegirPeriodo(nuevo: Periodo): void {
    Object.assign(periodo, nuevo);
    void generar();
  }

  function empezar(): void {
    peticion.reporte.value = null;
    peticion.error.value = '';
    intentado.value = false;
    if (disponible.value) void generar();
  }

  onMounted(empezar);
  watch(clave, empezar);
  const { reporte, cargando, error } = peticion;
  return { periodo, reporte, cargando, error, errorDeFechas, generar, elegirPeriodo };
}

/** El Excel del reporte que se está viendo, con su período; el botón se bloquea mientras se genera. */
export function usarExcelDeCultivos(reporte: Ref<ReporteDeCultivos | null>) {
  const avisos = usarAvisos();
  const exportando = ref(false);

  async function exportar(): Promise<void> {
    const visto = reporte.value;
    if (exportando.value || !visto) return;
    exportando.value = true;
    try {
      guardarArchivo(await apiReportesDeCultivos.exportar(visto.clave, { desde: visto.desde, hasta: visto.hasta }));
    } catch (fallo) {
      avisos.error(textoDelFallo(fallo));
    } finally {
      exportando.value = false;
    }
  }

  return { exportando, exportar };
}
