import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPlantillasDeCheque } from '../../servicios/plantillas-de-cheque.api';
import type { ResumenDeVersionConUso } from '../../servicios/tipos-de-plantillas-de-soporte';
import { ordenarVersiones } from './historia-de-plantillas';
import { usarCambioDeEstadoDePlantilla } from './usar-cambio-de-estado-de-plantilla';
import { usarPublicacionDeVersion } from './usar-publicacion-de-version';

/** La historia de una base: sus versiones con su uso, publicar una nueva y cambiar su estado. */
export function usarHistoriaDePlantilla(clave: string) {
  const { datos, cargando, cargar } = usarCarga(
    () => apiPlantillasDeCheque.versiones(clave),
    [] as ResumenDeVersionConUso[],
    'No se pudo cargar la historia de la base.',
  );
  const versiones = computed(() => ordenarVersiones(datos.value));
  /** La versión vigente: la de número más alto (inactivar y reactivar también agregan una). */
  const vigente = computed(() => versiones.value[0] ?? null);
  const estado = usarCambioDeEstadoDePlantilla(cargar);
  const publicacion = usarPublicacionDeVersion(cargar);
  return { versiones, vigente, cargando, estado, publicacion };
}
