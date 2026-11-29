import { computed, onMounted, reactive, watch } from 'vue';
import { usarMonedas } from '@/modulos/core/almacenes/monedas';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiDiferencial, type ReporteDelDiferencial } from '../../servicios/diferencial.api';
import { cargadorDeConsulta, estadoDeConsultaNuevo } from '../cargador-de-consulta';
import { opcionesDeTipos } from '../tipos-de-cambio/usar-reporte-de-tipos';
import { conReversion } from './etiquetas-del-diferencial';
import {
  errorDelFiltro,
  filtroDeLaConsulta,
  filtrosPorOmision,
  type FiltrosDelDiferencial,
} from './filtros-del-diferencial';

const TODAS = { valor: '', texto: 'Todas las monedas' };

function consultaDelReporte(filtros: FiltrosDelDiferencial) {
  const estado = estadoDeConsultaNuevo<ReporteDelDiferencial>();
  const cargar = cargadorDeConsulta(filtros, estado, {
    errorDelFiltro,
    pedir: (f) => apiDiferencial.reporte(filtroDeLaConsulta(f)),
    mensajeDeFallo: 'No se pudo calcular el diferencial cambiario.',
  });
  return { estado, cargar };
}

/**
 * El reporte «Diferencial cambiario»: al abrir pide el mes en curso con todas las monedas y vuelve a pedir al cambiar
 * el filtro. El Excel lleva el mismo filtro que la pantalla.
 */
export function usarDiferencial() {
  const monedas = usarMonedas();
  const filtros = reactive(filtrosPorOmision());
  const { estado, cargar } = consultaDelReporte(filtros);
  const intercambio = usarIntercambio(apiDiferencial.intercambio, async () => {});

  onMounted(() =>
    monedas
      .cargar()
      .catch(() => undefined)
      .then(cargar),
  );
  watch(filtros, () => void cargar());

  return {
    filtros,
    reporte: estado.datos,
    cargando: estado.cargando,
    errorDeConsulta: estado.errorDeConsulta,
    errorDelMes: computed(() => errorDelFiltro(filtros)),
    opciones: computed(() => [TODAS, ...opcionesDeTipos(monedas.catalogo)]),
    conReversion: computed(() => !!estado.datos.value && conReversion(estado.datos.value)),
    reintentar: cargar,
    exportar: () => intercambio.exportar(filtroDeLaConsulta(filtros)),
  };
}
