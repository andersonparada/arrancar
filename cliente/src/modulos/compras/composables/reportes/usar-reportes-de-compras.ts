import { computed, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportesDeCompras, type ReporteDeCompras } from '../../servicios/reportes.api';
import { fechaDeHoy } from '../ordenes/fechas';
import { consultaDe, errorDeFechas, lineaDelPeriodo, reportesPara, type Filtros } from './opciones-de-reporte';

const mensajeDe = (error: unknown, otro: string): string => (error instanceof Error ? error.message : otro);

function filtrosDeHoy(): Filtros {
  const hoy = fechaDeHoy();
  return { reporte: 'ordenes', cuales: 'pendientes', desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };
}

/** El reporte de los filtros puestos; solo cuenta la respuesta de lo último que se pidió. */
function usarElReporte(filtros: Filtros) {
  const avisos = usarAvisos();
  const reporte = ref<ReporteDeCompras | null>(null);
  const cargando = ref(false);
  const fallo = ref(false);
  let pedido = 0;

  async function cargar(): Promise<void> {
    const este = ++pedido;
    [reporte.value, fallo.value] = [null, false];
    if (errorDeFechas(filtros)) return;
    cargando.value = true;
    try {
      const respuesta = await apiReportesDeCompras.obtener(filtros.reporte, consultaDe(filtros));
      if (este === pedido) reporte.value = respuesta;
    } catch (error) {
      if (este !== pedido) return;
      fallo.value = true;
      avisos.error(mensajeDe(error, 'No se pudo armar el reporte.'));
    } finally {
      if (este === pedido) cargando.value = false;
    }
  }

  watch(() => JSON.stringify([filtros.reporte, consultaDe(filtros)]), cargar, { immediate: true });
  return { reporte, cargando, fallo, cargar };
}

/** Todo lo de la página de reportes de órdenes, para que ella solo arme. */
export function usarReportesDeCompras() {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const filtros = reactive(filtrosDeHoy());
  const { reporte, cargando, fallo, cargar } = usarElReporte(filtros);

  async function exportar(): Promise<void> {
    try {
      guardarArchivo(await apiReportesDeCompras.exportar(filtros.reporte, consultaDe(filtros)));
    } catch (error) {
      avisos.error(mensajeDe(error, 'No se pudo descargar el archivo.'));
    }
  }

  return {
    ...{ filtros, reporte, cargando, fallo, cargar, exportar },
    opciones: reportesPara((permiso) => sesion.puede(permiso)),
    error: computed(() => errorDeFechas(filtros)),
    lineas: computed(() => (reporte.value ? [lineaDelPeriodo(reporte.value)] : [])),
  };
}
