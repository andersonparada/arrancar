<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { textoDeFolios } from '../composables/edicion-de-impresion';
import type { Impresion } from '../servicios/impresiones.api';

/** Anular una impresión con hojas dañadas: pide el motivo y explica qué pasa con los folios. */
const props = defineProps<{ impresion: Impresion | null; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ cerrar: []; confirmar: [motivo: string] }>();
const motivo = ref('');
watch(
  () => props.impresion,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal
    :abierta="impresion !== null"
    :titulo="`Anular ${impresion?.nombreDelLibro ?? 'la impresión'}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-anulacion" class="space-y-4" @submit.prevent="emit('confirmar', motivo.trim())">
      <p v-if="impresion" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ textoDeFolios(impresion.folioDesde, impresion.folioHasta) }}. Los folios anulados no se reutilizan: para
        volver a imprimir se usan folios nuevos. Se baja una constancia de anulación para guardarla con el libro.
      </p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo (por ejemplo, hoja dañada)"
        multilinea
        requerido
        contar
        :longitud-maxima="500"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-anulacion"
        variante="peligro"
        :cargando="enviando"
        :deshabilitado="!motivo.trim()"
      >
        Anular impresión
      </BotonBase>
    </template>
  </VentanaModal>
</template>
