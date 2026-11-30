import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiArticulos, type Articulo } from '../../servicios/articulos.api';
import { usarBodegasYCategoriasDeFiltro } from '../compartido/usar-bodegas-y-categorias';
import type { DefinicionDeReporte } from './definiciones-de-reportes';
import { opcionesDeArticulosDelReporte, opcionesDeBodegasDelReporte } from './opciones-de-reporte';

/**
 * Los selectores de los filtros de un reporte: bodegas, categorías y artículos (estos solo si el reporte los pide y el
 * usuario puede verlos). Sin el permiso para ver un catálogo, su filtro no se ofrece.
 */
export function usarReferenciasDeReporte(definicion: Ref<DefinicionDeReporte | undefined>) {
  const sesion = usarSesion();
  const veTodas = sesion.puede('inventarios.bodegas.ver-todas');
  const puedeVerArticulos = sesion.puede('inventarios.articulos.ver');
  const base = usarBodegasYCategoriasDeFiltro();
  const { datos: articulos } = usarCarga(
    async () => (puedeVerArticulos ? apiArticulos.listar() : []),
    [] as Articulo[],
    'No se pudieron cargar los artículos.',
  );
  const esKardex = computed(() => definicion.value?.clave === 'kardex');
  const opcionesDeBodegas = computed(() => opcionesDeBodegasDelReporte(base.bodegas.value, esKardex.value, veTodas));
  return {
    veTodas,
    hayBodegas: base.hayBodegas,
    hayCategorias: base.hayCategorias,
    hayArticulos: puedeVerArticulos,
    opcionesDeBodegas,
    opcionesDeCategorias: base.opcionesDeCategorias,
    opcionesDeArticulos: computed(() => opcionesDeArticulosDelReporte(articulos.value)),
    /** La bodega con que abre el kardex de quien no ve todas: la primera por nombre (no puede pedir la empresa entera). */
    bodegaObligatoria: computed(() =>
      esKardex.value && !veTodas ? (opcionesDeBodegas.value[0]?.valor ?? null) : null,
    ),
  };
}
