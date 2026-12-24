import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { CatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';
import { usarCargaDeCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { notaDeCicloCerrado, opcionesDeCiclosParaCosecha } from './ciclos-cerrados-para-cosecha';
import { opcionesDeBodegasParaCosechar, opcionesDeProductos } from './opciones-de-cosecha';
import { baseDelCicloElegido, parcelasDelCicloElegido } from './parcela-de-la-cosecha';

/** Los productos del ciclo elegido: los de un ciclo en curso o, si está cerrado, solo sus subproductos. */
function productosDelCiclo(catalogos: CatalogosDeCultivos, cicloId: string | null) {
  const ofrecidos = [...catalogos.productosDeCiclos, ...catalogos.productosDeCiclosCerrados];
  return ofrecidos.find((ciclo) => ciclo.cicloId === cicloId)?.productos ?? [];
}

/** Los ciclos para elegir (con los cerrados que aún reciben subproductos) y la nota del ciclo cerrado elegido. */
function usarOpcionesDeCiclos(catalogos: Ref<CatalogosDeCultivos>, cicloId: Ref<string | null>) {
  const sesion = usarSesion();
  const dias = () => sesion.config('cultivos.cosechas.dias_subproducto_tras_cierre', 90);
  const cerrados = () => catalogos.value.ciclosCerradosParaSubproductos;
  return {
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaCosecha(catalogos.value.ciclosParaLabor, cerrados(), dias())),
    /** Lo que se le dice cuando el ciclo elegido ya está cerrado: solo subproductos y hasta cuándo. */
    notaDelCiclo: computed(() => notaDeCicloCerrado(cicloId.value, cerrados(), dias())),
  };
}

/**
 * Lo que se puede elegir al registrar una cosecha. Los ciclos, los productos de cada ciclo y las bodegas de su alcance
 * llegan de las listas para elegir de Cultivos: bastan los permisos de cosechar, sin ver ciclos, cultivos, costos ni
 * bodegas de Inventarios.
 */
export function usarReferenciasDeCosecha(cicloId: Ref<string | null>) {
  const carga = usarCargaDeCatalogosDeCultivos();
  const catalogos = carga.datos;
  const productos = computed(() => productosDelCiclo(catalogos.value, cicloId.value));
  return {
    productos,
    parcelas: computed(() => parcelasDelCicloElegido(catalogos.value, cicloId.value)),
    baseDelCiclo: computed(() => baseDelCicloElegido(catalogos.value, cicloId.value)),
    bodegas: computed(() => catalogos.value.bodegasParaCosechar),
    ultimasBodegas: computed(() => catalogos.value.ultimasBodegasDeCosecha),
    /** Ya cargó y no hay ninguna bodega en su alcance. */
    sinBodegas: computed(
      () => !carga.cargando.value && !carga.fallo.value && !catalogos.value.bodegasParaCosechar.length,
    ),
    ...usarOpcionesDeCiclos(catalogos, cicloId),
    opcionesDeBodegas: computed(() => opcionesDeBodegasParaCosechar(catalogos.value.bodegasParaCosechar)),
    opcionesDeProductos: computed(() => opcionesDeProductos(productos.value)),
  };
}
