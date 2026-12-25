import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiTercerosDelMovimiento, type TerceroDeBancos } from '../../servicios/terceros-del-movimiento.api';

/** A quiénes se puede elegir y en qué conceptos conviene; sin Terceros o sin poder verlos, no hay nada que ofrecer. */
export function usarTercerosDelMovimiento() {
  const sesion = usarSesion();
  const disponible = computed(() => sesion.moduloActivo('terceros') && sesion.puede('terceros.ver'));
  const { datos: terceros } = usarCarga(
    async () => (disponible.value ? apiTercerosDelMovimiento.listar() : []),
    [] as TerceroDeBancos[],
    'No se pudieron cargar los clientes y proveedores.',
  );
  const { datos: piden } = usarCarga(
    async () =>
      disponible.value && sesion.puede('bancos.conceptos.ver')
        ? apiTercerosDelMovimiento.quePidenTercero()
        : { conceptoIds: [] },
    { conceptoIds: [] as string[] },
    'No se pudo revisar qué conceptos piden tercero.',
  );
  const pideEsteConcepto = (conceptoId: string | null): boolean => piden.value.conceptoIds.includes(conceptoId ?? '');

  return { disponible, terceros, loPide: pideEsteConcepto };
}
