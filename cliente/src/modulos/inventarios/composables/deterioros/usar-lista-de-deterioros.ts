import { computed, reactive, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiArticulos, type Articulo } from '../../servicios/articulos.api';
import { apiDeterioros, type Deterioro, type FiltrosDeDeterioros } from '../../servicios/deterioros.api';
import { filtrosSinVacios, opcionesDeFiltro } from '../compartido/opciones-de-filtro';

/** Lo que el usuario elige para filtrar; vacío o `null` es «todos». */
export interface FiltrosDeLaListaDeDeterioros {
  articuloId: string | null;
  estado: string | null;
  desde: string;
  hasta: string;
}

const SIN_FILTROS: FiltrosDeLaListaDeDeterioros = { articuloId: null, estado: null, desde: '', hasta: '' };

/** Los artículos para elegir (si el usuario puede verlos), por nombre. */
export function usarArticulosParaDeterioro() {
  const verArticulos = usarSesion().puede('inventarios.articulos.ver');
  const { datos: articulos } = usarCarga(
    async () => (verArticulos ? apiArticulos.listar() : []),
    [] as Articulo[],
    'No se pudieron cargar los artículos.',
  );
  return {
    verArticulos,
    articulos,
    opcionesParaFiltrar: computed(() => opcionesDeFiltro(articulos.value, 'Todos los artículos')),
    opcionesParaElegir: computed(() => opcionesDeFiltro(articulos.value, 'Elija un artículo')),
  };
}

/** Los deterioros y reversiones con sus filtros. */
export function usarListaDeDeterioros() {
  const filtros = reactive<FiltrosDeLaListaDeDeterioros>({ ...SIN_FILTROS });
  const {
    datos: deterioros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiDeterioros.listar(filtrosSinVacios(filtros) as FiltrosDeDeterioros),
    [] as Deterioro[],
    'No se pudieron cargar los deterioros.',
  );
  watch(filtros, cargar);

  return {
    filtros,
    deterioros,
    cargando,
    recargar: cargar,
    hayFiltros: computed(() => Object.values(filtros).some((valor) => valor)),
    limpiar: () => Object.assign(filtros, SIN_FILTROS),
  };
}
