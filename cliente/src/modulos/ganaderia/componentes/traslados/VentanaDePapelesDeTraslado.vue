<script setup lang="ts">
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { numeroDeTraslado } from '../../composables/traslados/detalles-de-traslado';
import type { usarDocumentosDeRespaldo } from '../../composables/salidas/usar-documentos-de-respaldo';
import type { DocumentoDeRespaldo } from '../../servicios/documentos-de-respaldo.api';
import type { Traslado } from '../../servicios/traslados.api';
import DocumentosDeRespaldo from '../salidas/DocumentosDeRespaldo.vue';

defineProps<{
  traslado: Traslado | null;
  documentos: DocumentoDeRespaldo[];
  controlador: ReturnType<typeof usarDocumentosDeRespaldo>;
}>();
const emit = defineEmits<{ cerrar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="traslado !== null"
    :titulo="traslado ? `Papeles del traslado ${numeroDeTraslado(traslado)}` : 'Papeles del traslado'"
    @cerrar="emit('cerrar')"
  >
    <DocumentosDeRespaldo
      v-if="traslado"
      :documentos="documentos"
      permiso-escribir="ganaderia.traslados.crear"
      :controlador="controlador"
      :cerrado="traslado.estado === 'anulado'"
      ayuda="La guía de movilización que acompaña al ganado."
      dentro-de-ventana
    />
  </VentanaModal>
</template>
