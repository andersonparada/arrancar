import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCargosDeDepreciacion, type CargoDeDepreciacion } from '../../servicios/cargos-de-depreciacion.api';

const SIN_CARGOS: CargoDeDepreciacion[] = [];

/**
 * Con el módulo que deprecia apagado, la pantalla sale del menú; si ya se había cargado algo, se sigue pudiendo ver.
 * Devuelve si hay que ofrecer ese enlace.
 */
export function usarDepreciacionAnterior() {
  const sesion = usarSesion();
  const buscar =
    !sesion.moduloActivo('activos-fijos') &&
    sesion.puede('cultivos.cargos-por-depreciacion.ver') &&
    sesion.puede('cultivos.costos.ver');
  const { datos } = usarCarga(
    () => (buscar ? apiCargosDeDepreciacion.listar() : Promise.resolve(SIN_CARGOS)),
    SIN_CARGOS,
    'No se pudo revisar la depreciación ya cargada.',
  );
  return computed(() => datos.value.length > 0);
}
