import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarMonedas } from '@/modulos/core/almacenes/monedas';
import type { Moneda } from '@/modulos/core/servicios/monedas.api';
import { monedasConSerie } from '@/modulos/core/utilidades/opciones-de-moneda';
import { apiReporteDeTiposDeCambio, type ReporteDeTiposDeCambio } from '../../servicios/tipos-de-cambio.api';
import { errorDelFiltro, filtroDeLaConsulta, filtrosPorOmision, type FiltrosDeTiposDeCambio } from './filtros-de-tipos';

const MONEDA_PREFERIDA = 'USD';

/** El dólar si está entre las monedas ofrecidas; si no, la primera; si no hay, vacío. */
export const monedaInicial = (disponibles: Moneda[]): string =>
  disponibles.find((m) => m.codigo === MONEDA_PREFERIDA)?.codigo ?? disponibles[0]?.codigo ?? '';

/** Conserva la moneda que el usuario ya eligió si sigue ofrecida; si no, la inicial. */
export const monedaElegida = (actual: string, disponibles: Moneda[]): string =>
  actual && disponibles.some((m) => m.codigo === actual) ? actual : monedaInicial(disponibles);

const mensajeDe = (error: unknown, respaldo: string): string => (error instanceof Error ? error.message : respaldo);

/** Las opciones del selector: monedas activas o con serie del Banguat, por nombre. */
export const opcionesDeTipos = (catalogo: Moneda[]) =>
  monedasConSerie(catalogo).map((m) => ({ valor: m.codigo, texto: `${m.nombre} (${m.codigo})` }));

/** Lo que muestra la pantalla del reporte. */
export interface EstadoDelReporte {
  reporte: Ref<ReporteDeTiposDeCambio | null>;
  cargando: Ref<boolean>;
  errorDeConsulta: Ref<string>;
}

type PedirReporte = (filtros: FiltrosDeTiposDeCambio) => Promise<ReporteDeTiposDeCambio>;

function limpiar(estado: EstadoDelReporte): void {
  estado.reporte.value = null;
  estado.cargando.value = false;
}

/**
 * Pide el reporte con el filtro de ese momento. Una respuesta o un error que llegan tarde (ya cambió el filtro) se
 * descartan; un filtro inválido o una consulta fallida borran el reporte anterior para no mostrar ni imprimir datos
 * de otra moneda o de otro periodo.
 */
export function cargadorDelReporte(
  filtros: FiltrosDeTiposDeCambio,
  estado: EstadoDelReporte,
  pedir: PedirReporte = (f) => apiReporteDeTiposDeCambio.reporte(filtroDeLaConsulta(f)),
): () => Promise<void> {
  let consulta = 0;
  return async () => {
    const numero = ++consulta;
    estado.errorDeConsulta.value = '';
    if (errorDelFiltro(filtros)) return limpiar(estado);
    estado.cargando.value = true;
    try {
      const datos = await pedir(filtros);
      if (numero === consulta) estado.reporte.value = datos;
    } catch (error) {
      if (numero !== consulta) return;
      estado.reporte.value = null;
      estado.errorDeConsulta.value = mensajeDe(error, 'No se pudo cargar el reporte de tipos de cambio.');
    } finally {
      if (numero === consulta) estado.cargando.value = false;
    }
  };
}

/**
 * El reporte «Tipos de cambio»: al abrir elige el dólar (o la primera moneda ofrecida) y los últimos 30 días, y se
 * vuelve a pedir al cambiar el filtro. Se ofrecen las monedas activas y las que tienen serie del Banguat.
 */
export function usarReporteDeTipos() {
  const monedas = usarMonedas();
  const filtros = reactive(filtrosPorOmision());
  const estado: EstadoDelReporte = { reporte: ref(null), cargando: ref(true), errorDeConsulta: ref('') };
  const errorDelCatalogo = ref('');
  const opciones = computed(() => opcionesDeTipos(monedas.catalogo));
  const errorDelRango = computed(() => errorDelFiltro(filtros));
  const cargar = cargadorDelReporte(filtros, estado);

  async function iniciar(): Promise<void> {
    errorDelCatalogo.value = '';
    estado.cargando.value = true;
    await monedas.cargar();
    errorDelCatalogo.value = monedas.errorDeCarga;
    const elegida = monedaElegida(filtros.moneda, monedasConSerie(monedas.catalogo));
    const cambia = elegida !== filtros.moneda;
    filtros.moneda = elegida;
    if (!cambia) await cargar();
  }

  /** Reintenta lo que falló: el catálogo, o la consulta con el filtro que el usuario ya eligió. */
  const reintentar = (): Promise<void> => (errorDelCatalogo.value || !opciones.value.length ? iniciar() : cargar());

  onMounted(iniciar);
  watch(filtros, () => void cargar());

  return { filtros, ...estado, errorDelRango, opciones, errorDelCatalogo, reintentar };
}
