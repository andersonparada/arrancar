import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiReferenciasDeAplicacion, type BodegaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';
import { opcionesDeBodegas } from '../aplicaciones/opciones-de-aplicacion';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { opcionesDeCiclosParaCosecha, opcionesDeProductos } from './opciones-de-cosecha';

const SIN_BODEGAS: BodegaParaAplicar[] = [];

/** Pide la lista solo si el usuario puede verla; si no, queda vacía sin molestar con un error. */
function listaSiPuede<T>(puede: boolean, pedir: () => Promise<T>, vacia: T) {
  return usarCarga(() => (puede ? pedir() : Promise.resolve(vacia)), vacia, 'No se pudo cargar una lista.');
}

/**
 * Lo que se puede elegir al registrar una cosecha. Los ciclos y los productos de cada ciclo llegan de las listas para
 * elegir (bastan los permisos de cosechar, sin ver ciclos, cultivos ni costos); sin ver bodegas, no hay bodega que elegir.
 */
export function usarReferenciasDeCosecha(cicloId: Ref<string | null>) {
  const sesion = usarSesion();
  const catalogos = usarCatalogosDeCultivos();
  const bodegas = listaSiPuede(
    sesion.puede('inventarios.bodegas.ver'),
    () => apiReferenciasDeAplicacion.bodegas(),
    SIN_BODEGAS,
  ).datos;
  const productos = computed(
    () => catalogos.value.productosDeCiclos.find((ciclo) => ciclo.cicloId === cicloId.value)?.productos ?? [],
  );
  return {
    productos,
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaCosecha(catalogos.value.ciclosParaLabor)),
    opcionesDeBodegas: computed(() => opcionesDeBodegas(bodegas.value, [])),
    opcionesDeProductos: computed(() => opcionesDeProductos(productos.value)),
  };
}
