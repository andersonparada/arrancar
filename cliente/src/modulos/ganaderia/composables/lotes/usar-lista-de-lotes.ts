import { computed, reactive, ref, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiLotes, type EstadoDeLote, type FiltrosDeLotes, type LoteEnLista } from '../../servicios/lotes.api';

/** Lo que el operador eligió para ver los lotes; por omisión, los abiertos de todas las fincas. */
export interface FiltrosDeLaLista {
  localidadId: string | null;
  estado: EstadoDeLote | null;
}

/** Lo que se pide al servidor: solo lo que se eligió. */
export const consultaDeLotes = (filtros: FiltrosDeLaLista): FiltrosDeLotes => ({
  localidadId: filtros.localidadId ?? undefined,
  estado: filtros.estado ?? undefined,
});

/** Las fincas de los lotes vistos (sumadas a las ya conocidas), por nombre, para el filtro: sin pedir el catálogo. */
export function opcionesDeFincasDeLotes(
  lotes: readonly Pick<LoteEnLista, 'localidadId' | 'localidadNombre'>[],
  conocidas: ReadonlyMap<string, string> = new Map(),
): { valor: string | null; texto: string }[] {
  const todas = new Map(conocidas);
  for (const lote of lotes) todas.set(lote.localidadId, lote.localidadNombre);
  const fincas = [...todas].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  return [{ valor: null, texto: 'Todas las fincas' }, ...fincas.map(([valor, texto]) => ({ valor, texto }))];
}

/** Las fincas que han aparecido en la lista, para que el filtro no pierda opciones al filtrar. */
function recordarFincas(registros: Ref<LoteEnLista[]>) {
  const conocidas = ref(new Map<string, string>());
  watch(registros, (lotes) => {
    for (const lote of lotes) conocidas.value.set(lote.localidadId, lote.localidadNombre);
  });
  return conocidas;
}

/** Los lotes con el filtro de finca y de estado; al cambiar un filtro se vuelve a pedir la lista. */
export function usarListaDeLotes() {
  const filtros = reactive<FiltrosDeLaLista>({ localidadId: null, estado: 'abierto' });
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiLotes.listar(consultaDeLotes(filtros)),
    [] as LoteEnLista[],
    'No se pudieron cargar los lotes.',
  );
  watch(filtros, cargar);
  const conocidas = recordarFincas(registros);
  return {
    filtros,
    registros,
    cargando,
    fincas: computed(() => opcionesDeFincasDeLotes([], conocidas.value)),
    hayFiltros: computed(() => filtros.localidadId !== null || filtros.estado !== 'abierto'),
    quitarFiltros: () => Object.assign(filtros, { localidadId: null, estado: 'abierto' }),
    intercambio: usarIntercambio(apiLotes.intercambio, cargar),
  };
}
