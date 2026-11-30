<script setup lang="ts">
import { ref } from 'vue';
import { ExternalLink, FileUp } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { ACEPTAR_PDF_O_FOTO } from '../../composables/bajas/edicion-del-acta';

/** Un documento de la baja (el acta firmada o la denuncia): se abre en otra pestaña y, si se puede, se sube. */
defineProps<{
  titulo: string;
  tiene: boolean;
  direccion: string;
  puedeSubir: boolean;
  enviando: boolean;
  textoVacio: string;
}>();
const emit = defineEmits<{ subir: [archivo: File] }>();
const selector = ref<HTMLInputElement | null>(null);

/** Entrega el archivo y limpia el selector, para poder volver a elegir el mismo. */
function alElegir(): void {
  const elegido = selector.value?.files?.[0];
  if (elegido) emit('subir', elegido);
  if (selector.value) selector.value.value = '';
}
</script>

<template>
  <div class="space-y-2" role="group" :aria-label="titulo">
    <h3 class="text-sm font-semibold">{{ titulo }}</h3>
    <p v-if="!tiene" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textoVacio }}</p>
    <div class="flex flex-wrap gap-2">
      <a
        v-if="tiene"
        :href="direccion"
        target="_blank"
        rel="noopener"
        class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-campo-700 ring-1 ring-tierra-200 hover:bg-tierra-100 dark:text-campo-400 dark:ring-tierra-700 dark:hover:bg-tierra-700"
      >
        <ExternalLink class="size-4" aria-hidden="true" />
        Abrir en otra pestaña
      </a>
      <BotonBase
        v-if="puedeSubir"
        variante="secundario"
        pequeno
        :icono="FileUp"
        :cargando="enviando"
        @click="selector?.click()"
      >
        {{ tiene ? 'Reemplazar archivo' : 'Subir archivo' }}
      </BotonBase>
      <input
        ref="selector"
        type="file"
        :accept="ACEPTAR_PDF_O_FOTO"
        class="hidden"
        :aria-label="`Elegir ${titulo.toLowerCase()} (PDF o foto)`"
        @change="alElegir"
      />
    </div>
  </div>
</template>
