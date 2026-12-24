import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { errorDelPeriodo, periodoPorOmision, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import { apiReportesDeCultivos, type PedidoDeReporte, type ReporteDeCultivos } from '../../servicios/reportes.api';
import { REPORTE_POR_CICLO } from './catalogo-de-reportes';
import { inicioDesdeLaDireccion, pedidoDelReporte } from './filtro-de-ciclo';

/** Lo que dijo el servidor, que ya explica cómo corregir. */
const textoDelFallo = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo armar el reporte. Revise su conexión e intente de nuevo.';

/** La petición del reporte: descarta la respuesta de un pedido que ya quedó viejo y deja el mensaje si falla. */
function usarPeticion() {
  const reporte = ref<ReporteDeCultivos | null>(null);
  const cargando = ref(false);
  const error = ref('');
  let pedido = 0;

  async function pedir(clave: string, filtro: PedidoDeReporte): Promise<void> {
    const mio = ++pedido;
    cargando.value = true;
    error.value = '';
    try {
      const traido = await apiReportesDeCultivos.obtener(clave, filtro);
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

/** El período y el ciclo elegidos; al llegar desde la ficha de un ciclo, los trae la dirección. */
function usarFiltro(clave: Ref<string>) {
  const ruta = useRoute();
  const periodo = reactive<Periodo>(periodoPorOmision(new Date()));
  const cicloId = ref<string | null>(null);

  function reiniciar(): void {
    const inicio = inicioDesdeLaDireccion(ruta.query);
    cicloId.value = clave.value === REPORTE_POR_CICLO ? inicio.cicloId : null;
    if (cicloId.value && inicio.desde) periodo.desde = inicio.desde;
  }

  return { periodo, cicloId, reiniciar };
}

/** Un reporte de Cultivos por su clave y filtro. Se arma al abrir (salvo sin permiso) y cada vez que se pide. */
export function usarReporteDeCultivos(clave: Ref<string>, disponible: Ref<boolean>) {
  const { periodo, cicloId, reiniciar } = usarFiltro(clave);
  const peticion = usarPeticion();
  const intentado = ref(false);
  const errorDeFechas = computed(() => (intentado.value ? errorDelPeriodo(periodo) : null));

  async function generar(): Promise<void> {
    intentado.value = true;
    if (!errorDelPeriodo(periodo)) await peticion.pedir(clave.value, pedidoDelReporte(periodo, cicloId.value));
  }

  function elegirPeriodo(nuevo: Periodo): void {
    Object.assign(periodo, nuevo);
    void generar();
  }

  function empezar(): void {
    peticion.reporte.value = null;
    peticion.error.value = '';
    intentado.value = false;
    reiniciar();
    if (disponible.value) void generar();
  }

  onMounted(empezar);
  watch(clave, empezar);
  const { reporte, cargando, error } = peticion;
  return { periodo, cicloId, reporte, cargando, error, errorDeFechas, generar, elegirPeriodo };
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
      const filtro = pedidoDelReporte({ desde: visto.desde, hasta: visto.hasta }, visto.ciclo?.id ?? null);
      guardarArchivo(await apiReportesDeCultivos.exportar(visto.clave, filtro));
    } catch (fallo) {
      avisos.error(textoDelFallo(fallo));
    } finally {
      exportando.value = false;
    }
  }

  return { exportando, exportar };
}
