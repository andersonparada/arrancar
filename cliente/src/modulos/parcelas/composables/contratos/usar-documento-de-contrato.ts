import { computed } from 'vue';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import { apiContratos } from '../../servicios/contratos.api';

/** Subir o reemplazar el documento del contrato de la ficha; al terminar se vuelve a leer la ficha. */
export function usarDocumentoDeContrato(contratoId: string, recargar: () => Promise<void>) {
  const subida = usarSubidaDeDocumento(
    (id, archivo) => apiContratos.subirDocumento(id, archivo),
    recargar,
    'Documento guardado.',
  );
  return {
    enviando: computed(() => subida.enCurso.value !== null),
    direccion: apiContratos.direccionDelDocumento(contratoId),
    subir: (archivo: File) => subida.subir(contratoId, archivo),
  };
}
