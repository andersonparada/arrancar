import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiCierres, type ExistenciaAlCierre } from '../../servicios/cierres.api';
import { agruparPorTipo, bodegasDeLaFoto, filtrarExistencias, valorDeLosRenglones } from './existencias-al-cierre';

/** La foto de un mes cerrado, con la búsqueda y la bodega que se eligen en pantalla (el servidor ya recortó a su alcance). */
export function usarExistenciasAlCierre(periodo: string) {
  const { datos, cargando } = usarCarga(
    () => apiCierres.existencias(periodo),
    [] as ExistenciaAlCierre[],
    'No se pudieron cargar las existencias del cierre.',
  );
  const texto = ref('');
  const bodegaId = ref<string | null>(null);
  const visibles = computed(() => filtrarExistencias(datos.value, { bodegaId: bodegaId.value, texto: texto.value }));
  const opcionesDeBodegas = computed<OpcionDeRegistro[]>(() => [
    { valor: null, texto: 'Todas las bodegas' },
    ...bodegasDeLaFoto(datos.value).map((bodega) => ({ valor: bodega.id, texto: bodega.nombre })),
  ]);

  return {
    texto,
    bodegaId,
    cargando,
    total: computed(() => datos.value.length),
    visibles,
    grupos: computed(() => agruparPorTipo(visibles.value)),
    valor: computed(() => valorDeLosRenglones(visibles.value)),
    opcionesDeBodegas,
    hayBodegas: computed(() => opcionesDeBodegas.value.length > 2),
  };
}
