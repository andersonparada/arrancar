import { computed, watch, type UnwrapNestedRefs } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import {
  apiReferenciasDeInventario,
  type BodegaParaDescargar,
  type ExistenciaParaDescargar,
} from '../../servicios/referencias-de-inventario.api';
import { existenciaDelArticulo, lotesDelArticulo, opcionesDeBodegasParaDescargar } from './edicion-de-descarga';

const SIN_BODEGAS: BodegaParaDescargar[] = [];
const SIN_EXISTENCIAS: ExistenciaParaDescargar[] = [];

/** Las bodegas activas de Inventarios, pedidas solo si el usuario puede verlas. */
function usarBodegas(puede: boolean) {
  return usarCarga(
    () => (puede ? apiReferenciasDeInventario.bodegas() : Promise.resolve(SIN_BODEGAS)),
    SIN_BODEGAS,
    'No se pudieron cargar las bodegas de Inventarios.',
  );
}

/** Lo que hay en la bodega elegida; se vuelve a pedir cada vez que cambia la bodega. */
function usarExistenciasDeLaBodega(puede: boolean, bodegaId: () => string | null) {
  const existencias = usarCarga(
    () => {
      const bodega = bodegaId();
      return puede && bodega ? apiReferenciasDeInventario.existencias(bodega) : Promise.resolve(SIN_EXISTENCIAS);
    },
    SIN_EXISTENCIAS,
    'No se pudo consultar lo que hay en la bodega.',
  );
  watch(bodegaId, () => void existencias.cargar());
  return existencias;
}

/**
 * Las bodegas de Inventarios y lo que hay del artículo en la bodega elegida, para descontar al aplicar. Cada lista se
 * pide solo si el usuario puede verla: sin ver bodegas no se ofrece el descuento, y sin ver existencias no se muestra
 * cuánto hay (el servidor valida igual al guardar).
 */
export function usarReferenciasDeDescarga(entrada: {
  bodegaId: () => string | null;
  articuloId: () => string | null;
  loteId?: () => string | null;
}) {
  const sesion = usarSesion();
  const puedeVerBodegas = sesion.puede('inventarios.bodegas.ver') || sesion.puede('inventarios.bodegas.ver-todas');
  const puedeVerExistencias = sesion.puede('inventarios.existencias.ver');
  const bodegas = usarBodegas(puedeVerBodegas);
  const existencias = usarExistenciasDeLaBodega(puedeVerExistencias, entrada.bodegaId);
  return {
    puedeDescontar: puedeVerBodegas,
    puedeVerExistencias,
    opcionesDeBodegas: computed(() => opcionesDeBodegasParaDescargar(bodegas.datos.value)),
    existencias: existencias.datos,
    lotes: computed(() => lotesDelArticulo(existencias.datos.value, entrada.articuloId())),
    hay: computed(() =>
      existenciaDelArticulo(existencias.datos.value, entrada.articuloId(), entrada.loteId?.() ?? null),
    ),
    codigoDeLote: (id: string | null): string | null =>
      existencias.datos.value.find((fila) => fila.loteId === id)?.loteCodigo ?? null,
    nombreDeBodega: (id: string | null): string | null =>
      bodegas.datos.value.find((bodega) => bodega.id === id)?.nombre ?? null,
  };
}

/** Lo que devuelve `usarReferenciasDeDescarga` con sus referencias abiertas, para pasarlo a un componente. */
export type ReferenciasDeDescarga = UnwrapNestedRefs<ReturnType<typeof usarReferenciasDeDescarga>>;
