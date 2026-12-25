import { reactive, watch } from 'vue';
import { useRoute } from 'vue-router';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiMovimientos, type ReporteDeMovimientos } from '../../servicios/movimientos.api';
import { filtroDeLaConsulta, filtrosDeLaRuta, type FiltrosDeMovimientos } from './filtros-de-movimientos';

const REPORTE_VACIO: ReporteDeMovimientos = {
  saldoAnterior: null,
  filas: [],
  saldoFinal: null,
  sinClasificar: { cantidad: 0, montoDeEntradas: '0.00', montoDeSalidas: '0.00' },
};

/** El reporte de movimientos: filtrarlo por cuenta y fechas; recarga solo al cambiar el filtro. */
export function usarReporteDeMovimientos() {
  const filtros = reactive<FiltrosDeMovimientos>(filtrosDeLaRuta(useRoute().query));
  const {
    datos: reporte,
    cargando,
    cargar,
  } = usarCarga(
    () => apiMovimientos.reporte(filtroDeLaConsulta(filtros)),
    REPORTE_VACIO,
    'No se pudo cargar el reporte de movimientos.',
  );
  watch(filtros, cargar);

  return { filtros, reporte, cargando, cargar };
}
