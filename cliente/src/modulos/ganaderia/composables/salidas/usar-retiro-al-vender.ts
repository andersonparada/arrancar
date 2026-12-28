import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAplicaciones, type AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import { retirosDeLoElegido, type LoElegidoParaVender } from './retiro-al-elegir';

/** El aviso del retiro de carne al elegir, antes de intentar la venta; quien no ve sanidad lo sabe al guardar. */
export function usarRetiroAlVender(venta: Ref<LoElegidoParaVender>) {
  const sesion = usarSesion();
  const { datos } = usarCarga(
    () =>
      sesion.puede('ganaderia.sanidad.ver')
        ? apiAplicaciones.enRetiro({ clase: 'carne' })
        : Promise.resolve([] as AnimalEnRetiro[]),
    [] as AnimalEnRetiro[],
    'No se pudo saber qué animales están en retiro.',
  );
  return computed(() => retirosDeLoElegido(venta.value, datos.value));
}
