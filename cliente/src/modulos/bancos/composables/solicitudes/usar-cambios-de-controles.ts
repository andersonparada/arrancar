import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiSolicitudes, type CambioDeControl } from '../../servicios/solicitudes.api';
import { cambioLegible } from './cambios-de-controles';

/** Quién cambió por última vez cada control de las aprobaciones; solo se pide si quien mira puede aprobar. */
export function usarCambiosDeControles() {
  const puedeAprobar = usarSesion().puede('bancos.solicitudes.aprobar');
  const { datos } = usarCarga(
    () => (puedeAprobar ? apiSolicitudes.cambiosDeControles() : Promise.resolve([])),
    [] as CambioDeControl[],
    'No se pudieron cargar los cambios de los controles de aprobación.',
  );
  return { cambios: computed(() => datos.value.map(cambioLegible)) };
}
