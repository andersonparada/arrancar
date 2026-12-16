import { computed, type Ref } from 'vue';
import { usarCargaDeCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { opcionesDeBodegasParaCosechar, opcionesDeCiclosParaCosecha, opcionesDeProductos } from './opciones-de-cosecha';

/**
 * Lo que se puede elegir al registrar una cosecha. Los ciclos, los productos de cada ciclo y las bodegas de su alcance
 * llegan de las listas para elegir de Cultivos: bastan los permisos de cosechar, sin ver ciclos, cultivos, costos ni
 * bodegas de Inventarios.
 */
export function usarReferenciasDeCosecha(cicloId: Ref<string | null>) {
  const carga = usarCargaDeCatalogosDeCultivos();
  const catalogos = carga.datos;
  const productos = computed(
    () => catalogos.value.productosDeCiclos.find((ciclo) => ciclo.cicloId === cicloId.value)?.productos ?? [],
  );
  return {
    productos,
    bodegas: computed(() => catalogos.value.bodegasParaCosechar),
    ultimasBodegas: computed(() => catalogos.value.ultimasBodegasDeCosecha),
    /** Ya cargó y no hay ninguna bodega en su alcance. */
    sinBodegas: computed(
      () => !carga.cargando.value && !carga.fallo.value && !catalogos.value.bodegasParaCosechar.length,
    ),
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaCosecha(catalogos.value.ciclosParaLabor)),
    opcionesDeBodegas: computed(() => opcionesDeBodegasParaCosechar(catalogos.value.bodegasParaCosechar)),
    opcionesDeProductos: computed(() => opcionesDeProductos(productos.value)),
  };
}
