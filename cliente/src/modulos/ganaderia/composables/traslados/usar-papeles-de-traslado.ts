import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDocumentosDeRespaldo, type DocumentoDeRespaldo } from '../../servicios/documentos-de-respaldo.api';
import type { Traslado } from '../../servicios/traslados.api';
import { usarDocumentosDeRespaldo } from '../salidas/usar-documentos-de-respaldo';

/** Los papeles del traslado elegido; una respuesta atrasada no pisa a los de otro traslado. */
function usarListaDePapeles(traslado: Ref<Traslado | null>) {
  const avisos = usarAvisos();
  const documentos = ref<DocumentoDeRespaldo[]>([]);
  const id = () => traslado.value?.id ?? '';

  async function cargar(): Promise<void> {
    const pedido = id();
    if (!pedido) return;
    try {
      const lista = await apiDocumentosDeRespaldo.listar('traslado', pedido);
      if (pedido === id()) documentos.value = lista;
    } catch (causa) {
      avisos.error(causa instanceof Error ? causa.message : 'No se pudieron cargar los papeles del traslado.');
    }
  }

  return { documentos, id, cargar };
}

/** La ventana de los papeles de un traslado (la guía de movilización y sus archivos). */
export function usarPapelesDeTraslado() {
  const traslado = ref<Traslado | null>(null);
  const { documentos, id, cargar } = usarListaDePapeles(traslado);

  async function abrir(elegido: Traslado): Promise<void> {
    documentos.value = [];
    traslado.value = elegido;
    await cargar();
  }

  return {
    traslado,
    documentos,
    abrir,
    cerrar: () => (traslado.value = null),
    controlador: usarDocumentosDeRespaldo('traslado', id, cargar),
  };
}
