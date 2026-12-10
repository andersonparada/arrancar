import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiReporteDeSolicitudes, type ReporteDeSolicitudes } from '../../servicios/reporte-de-solicitudes.api';
import { errorDeRango } from '../comunes/rango-de-fechas';
import { filtroDelReporte, filtrosDelReportePorOmision } from './filtros-del-reporte-de-solicitudes';

const REPORTE_VACIO: ReporteDeSolicitudes = { filas: [], totales: [] };

/** El reporte «Solicitudes de pago» con sus filtros; recarga solo al cambiarlos, si el rango sirve. */
export function usarReporteDeSolicitudes() {
  const filtros = reactive(filtrosDelReportePorOmision());
  const errorDelRango = computed(() => errorDeRango(filtros));
  const {
    datos: reporte,
    cargando,
    cargar,
  } = usarCarga(
    () => apiReporteDeSolicitudes.reporte(filtroDelReporte(filtros)),
    REPORTE_VACIO,
    'No se pudo cargar el reporte de solicitudes.',
  );
  watch(filtros, () => {
    if (!errorDelRango.value) void cargar();
  });

  return { filtros, reporte, cargando, errorDelRango };
}
