import { computed, reactive } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiLotes, type LoteEnLista, type MuertesSinCausa, type SaldoDeCategoria } from '../../servicios/lotes.api';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { admiteCabezas, lotesPorCabezas } from './lotes-por-cabezas';

/** Los saldos por categoría de los lotes que se van eligiendo, pedidos una sola vez. */
function usarSaldos() {
  const saldos = reactive(new Map<string, SaldoDeCategoria[]>());
  const sinCausa = reactive(new Map<string, MuertesSinCausa>());

  async function pedir(loteId: string | null): Promise<void> {
    if (!loteId || saldos.has(loteId)) return;
    try {
      const ficha = await apiLotes.obtener(loteId);
      saldos.set(loteId, ficha.saldos ?? []);
      if (ficha.muertesSinCausa) sinCausa.set(loteId, ficha.muertesSinCausa);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo leer cuántas cabezas hay en el lote.');
    }
  }

  return {
    pedir,
    de: (loteId: string | null): SaldoDeCategoria[] => (loteId ? (saldos.get(loteId) ?? []) : []),
    sinCausaDe: (loteId: string | null): MuertesSinCausa | undefined => (loteId ? sinCausa.get(loteId) : undefined),
    olvidar: () => {
      saldos.clear();
      sinCausa.clear();
    },
  };
}

/**
 * Los lotes por cabezas abiertos, para elegirlos. Solo se piden si la empresa maneja especies que los admiten y el
 * usuario ve lotes: si no, las pantallas no los nombran.
 */
export function usarLotesPorCabezas() {
  const sesion = usarSesion();
  const habilitadas = usarEspeciesHabilitadas();
  const aplica = computed(() => admiteCabezas(habilitadas.value) && sesion.puede('ganaderia.lotes.ver'));
  const { datos, cargando, cargar } = usarCarga(
    () => (aplica.value ? apiLotes.listar({ estado: 'abierto' }) : Promise.resolve([] as LoteEnLista[])),
    [] as LoteEnLista[],
    'No se pudieron cargar los lotes.',
  );
  const conCabezas = computed(() => admiteCabezas(habilitadas.value));
  const lotes = computed(() => lotesPorCabezas(datos.value));
  return { lotes, conCabezas, cargando, cargar, saldos: usarSaldos() };
}

export type LotesPorCabezas = ReturnType<typeof usarLotesPorCabezas>;
