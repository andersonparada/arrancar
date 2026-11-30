import { computed } from 'vue';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import { apiInmuebles } from '../../servicios/inmuebles.api';

/** Subir o reemplazar la escritura del inmueble de la ficha; al terminar se vuelve a leer la ficha. */
export function usarEscrituraDeInmueble(inmuebleId: string, recargar: () => Promise<void>) {
  const subida = usarSubidaDeDocumento(
    (id, archivo) => apiInmuebles.subirEscritura(id, archivo),
    recargar,
    'Escritura guardada.',
  );
  return {
    enviando: computed(() => subida.enCurso.value !== null),
    direccion: apiInmuebles.direccionDeLaEscritura(inmuebleId),
    subir: (archivo: File) => subida.subir(inmuebleId, archivo),
  };
}
