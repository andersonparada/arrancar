import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarMonedas } from '@/modulos/core/almacenes/monedas';
import type { Moneda } from '@/modulos/core/servicios/monedas.api';
import { apiReporteDeTiposDeCambio, type ReporteDeTiposDeCambio } from '../../servicios/tipos-de-cambio.api';
import { errorDelFiltro, filtroDeLaConsulta, filtrosPorOmision, type FiltrosDeTiposDeCambio } from './filtros-de-tipos';

const MONEDA_PREFERIDA = 'USD';

/** El dólar si está entre las monedas disponibles; si no, la primera; si no hay, vacío. */
export const monedaInicial = (disponibles: Moneda[]): string =>
  disponibles.find((m) => m.codigo === MONEDA_PREFERIDA)?.codigo ?? disponibles[0]?.codigo ?? '';

/** Pide el reporte con el filtro de ese momento; una respuesta que llega tarde (ya cambió el filtro) se descarta. */
function cargadorDelReporte(
  filtros: FiltrosDeTiposDeCambio,
  reporte: Ref<ReporteDeTiposDeCambio | null>,
  cargando: Ref<boolean>,
): () => Promise<void> {
  const avisos = usarAvisos();
  let consulta = 0;
  return async () => {
    if (errorDelFiltro(filtros)) return;
    const numero = ++consulta;
    cargando.value = true;
    try {
      const datos = await apiReporteDeTiposDeCambio.reporte(filtroDeLaConsulta(filtros));
      if (numero === consulta) reporte.value = datos;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar el reporte de tipos de cambio.');
    } finally {
      if (numero === consulta) cargando.value = false;
    }
  };
}

/**
 * El reporte «Tipos de cambio»: al abrir elige el dólar (o la primera moneda disponible) y los últimos 30 días, y se
 * vuelve a pedir al cambiar el filtro mientras el filtro sirva.
 */
export function usarReporteDeTipos() {
  const monedas = usarMonedas();
  const filtros = reactive(filtrosPorOmision());
  const reporte = ref<ReporteDeTiposDeCambio | null>(null);
  const cargando = ref(true);
  const errorDelRango = computed(() => errorDelFiltro(filtros));
  const cargar = cargadorDelReporte(filtros, reporte, cargando);

  onMounted(async () => {
    await monedas.cargar().catch(() => undefined);
    filtros.moneda = monedaInicial(monedas.disponibles);
    cargando.value = !!filtros.moneda;
    if (filtros.moneda) await cargar();
  });
  watch(filtros, () => void cargar());

  return { filtros, reporte, cargando, errorDelRango };
}
