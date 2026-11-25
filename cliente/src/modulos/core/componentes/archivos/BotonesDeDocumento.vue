<script setup lang="ts">
import { ref } from 'vue';
import { ExternalLink, FileUp } from 'lucide-vue-next';
import { ACEPTAR_PDF_O_FOTO } from '../../utilidades/documentos';
import BotonBase from '../BotonBase.vue';

/**
 * Las acciones de un documento adjunto a un registro (PDF o foto): abrirlo en otra pestaña y subirlo o reemplazarlo.
 * Solo muestra y avisa: quien lo usa sube el archivo y decide con `puedeSubir` si el registro todavía lo admite.
 */
const props = defineProps<{
  /** Qué documento es, en minúscula y con su artículo: «la escritura», «el plano». */
  nombre: string;
  tiene: boolean;
  /** Dónde se abre; el servidor lo sirve con la sesión de la cookie. */
  direccion: string;
  /** Permiso de quien sube. */
  permiso: string;
  puedeSubir?: boolean;
  enviando?: boolean;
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
  <div class="flex flex-wrap items-center gap-1 print:hidden">
    <a
      v-if="tiene"
      :href="direccion"
      target="_blank"
      rel="noopener"
      class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-campo-700 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-400 dark:hover:bg-tierra-800"
    >
      <ExternalLink class="size-4" aria-hidden="true" />
      Ver {{ nombre }}
      <span class="sr-only">(se abre en otra pestaña)</span>
    </a>
    <span v-else class="px-1 text-sm text-tierra-500">Sin {{ nombre }}</span>
    <span v-if="puedeSubir ?? true" v-permiso="permiso" class="contents">
      <BotonBase variante="fantasma" pequeno :icono="FileUp" :cargando="props.enviando" @click="selector?.click()">
        {{ tiene ? 'Reemplazar' : 'Subir' }}
        <span class="sr-only">{{ nombre }}</span>
      </BotonBase>
      <input
        ref="selector"
        type="file"
        :accept="ACEPTAR_PDF_O_FOTO"
        class="hidden"
        :aria-label="`Elegir ${nombre} (PDF o foto)`"
        @change="alElegir"
      />
    </span>
  </div>
</template>
