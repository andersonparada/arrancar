<script setup lang="ts">
import { FileDown, Upload } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Ver el respaldo adjunto y, mientras es borrador, adjuntarlo o reemplazarlo (PDF o foto). */
defineProps<{ tieneArchivo: boolean; puedeAdjuntar: boolean; ocupado: boolean }>();
const emit = defineEmits<{ ver: []; subir: [archivo: File] }>();

function alElegir(evento: Event): void {
  const entrada = evento.target as HTMLInputElement;
  const archivo = entrada.files?.[0];
  entrada.value = '';
  if (archivo) emit('subir', archivo);
}
</script>

<template>
  <div v-if="tieneArchivo || puedeAdjuntar" class="flex flex-wrap gap-2">
    <BotonBase
      v-if="tieneArchivo"
      variante="secundario"
      :icono="FileDown"
      :deshabilitado="ocupado"
      @click="emit('ver')"
    >
      Ver respaldo adjunto
    </BotonBase>
    <label
      v-if="puedeAdjuntar"
      class="inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 focus-within:ring-2 focus-within:ring-campo-500 hover:bg-tierra-100 dark:ring-tierra-700 dark:hover:bg-tierra-800"
    >
      <Upload class="size-4" aria-hidden="true" />
      {{ tieneArchivo ? 'Reemplazar el respaldo' : 'Adjuntar respaldo (PDF o foto)' }}
      <input type="file" accept="application/pdf,image/*" class="sr-only" :disabled="ocupado" @change="alElegir" />
    </label>
  </div>
</template>
