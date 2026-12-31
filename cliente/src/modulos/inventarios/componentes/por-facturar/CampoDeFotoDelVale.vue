<script setup lang="ts">
import { useId } from 'vue';
import { Camera } from 'lucide-vue-next';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';

/** La foto del vale: en el celular deja tomarla o elegirla de la galería. */
defineProps<{ error?: string }>();
const foto = defineModel<File | null>({ required: true });
const id = useId();

function alElegir(evento: Event): void {
  foto.value = (evento.target as HTMLInputElement).files?.[0] ?? null;
}
</script>

<template>
  <div>
    <input
      :id="id"
      type="file"
      :accept="ACEPTAR_PDF_O_FOTO"
      class="peer sr-only"
      :aria-invalid="!!error"
      :aria-describedby="`${id}-nota`"
      @change="alElegir"
    />
    <label
      :for="id"
      class="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-tierra-400 px-4 py-3 text-sm font-medium peer-focus-visible:outline-2 peer-focus-visible:outline-campo-500 hover:bg-tierra-100 dark:border-tierra-600 dark:hover:bg-tierra-800"
    >
      <Camera class="size-5 shrink-0" aria-hidden="true" />
      <span class="min-w-0 break-all">{{ foto ? `Foto elegida: ${foto.name}` : 'Foto del vale' }}</span>
    </label>
    <p v-if="error" :id="`${id}-nota`" role="alert" class="mt-1 text-sm text-red-700 dark:text-red-300">{{ error }}</p>
    <p v-else :id="`${id}-nota`" class="mt-1 text-xs text-tierra-500">
      Recomendada: sin ella la entrada queda señalada «Sin foto».
    </p>
  </div>
</template>
