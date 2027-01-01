<script setup lang="ts">
import { ref } from 'vue';
import { Camera, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';

/** La foto de la boleta de pesaje: en el celular, el selector ofrece la cámara. */
defineProps<{ archivo: File | null }>();
const emit = defineEmits<{ elegir: [archivo: File | null] }>();
const selector = ref<HTMLInputElement | null>(null);

function alElegir(): void {
  const elegido = selector.value?.files?.[0];
  if (elegido) emit('elegir', elegido);
  if (selector.value) selector.value.value = '';
}
</script>

<template>
  <div class="space-y-1">
    <p class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Boleta de la báscula</p>
    <div class="flex flex-wrap items-center gap-2">
      <BotonBase variante="secundario" :icono="Camera" @click="selector?.click()">
        {{ archivo ? 'Cambiar la foto' : 'Tomar o elegir la foto' }}
      </BotonBase>
      <template v-if="archivo">
        <span class="min-w-0 text-sm break-all">{{ archivo.name }}</span>
        <BotonBase variante="fantasma" pequeno :icono="X" aria-label="Quitar la foto" @click="emit('elegir', null)" />
      </template>
    </div>
    <input
      ref="selector"
      type="file"
      class="hidden"
      :accept="ACEPTAR_PDF_O_FOTO"
      aria-label="Elegir la foto de la boleta (PDF o foto)"
      @change="alElegir"
    />
    <p class="text-xs text-tierra-500">Sirve la boleta, una foto de la báscula o la hoja del destace.</p>
  </div>
</template>
