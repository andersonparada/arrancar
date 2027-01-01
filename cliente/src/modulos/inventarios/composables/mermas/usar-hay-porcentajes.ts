import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiMermas, type MargenDeMerma } from '../../servicios/mermas.api';

/** Si hay algún porcentaje vigente, para recordar al cerrar un conteo qué no es merma. */
export function usarHayPorcentajesDeMerma() {
  const puedeVer = usarSesion().puede('inventarios.mermas.ver');
  const { datos } = usarCarga(
    async () => (puedeVer ? apiMermas.listar() : []),
    [] as MargenDeMerma[],
    'No se pudieron cargar los porcentajes de merma.',
  );
  return computed(() => datos.value.some((margen) => margen.estado === 'vigente'));
}
